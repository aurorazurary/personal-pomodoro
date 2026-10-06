import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSettings } from "@/features/settings/settingsStore";
import { selectActiveTask, useTasksStore } from "@/features/tasks/tasksStore";
import { recordSession } from "@/features/history/recordSession";
import { playChime } from "@/lib/sound";
import { showNotification } from "@/lib/notify";
import { todayKey } from "@/lib/format";
import { modeAfterSkip, nextMode, remainingMs } from "./engine";
import { durationMs, MODES, type ModeId } from "./modes";
import { closeSegment, type OpenSegment, type RawSegment } from "./segments";

interface TimerState {
  mode: ModeId;
  /** Remaining time while paused. Ignored while running. */
  pausedRemainingMs: number;
  /** Wall-clock end time while running, null while paused. Using a timestamp keeps the timer accurate in background tabs. */
  endAt: number | null;
  /** When the current session was first started, null if not started yet. */
  startedAt: number | null;
  focusDoneToday: number;
  day: string;
  /** Relaxation activity picked during the current break. */
  breakActivityId: string | null;
  /** Break log: ids of activities ticked as done during the current break. */
  breakDone: string[];
  /** Break log: free-text note for the current break. */
  breakNote: string;
  /** Focus mode: finished stretches of work on a task this session. */
  segments: RawSegment[];
  /** Focus mode: the stretch currently running, if any. */
  openSegment: OpenSegment | null;
}

interface TimerActions {
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  setMode: (mode: ModeId) => void;
  /** Timer ran out. Called by the ticker. */
  complete: () => void;
  /** Move on early. Logged as "skipped" if the session had been started; doesn't count toward focus totals. */
  skip: () => void;
  /**
   * Start `mode`. If it's the current mode this is just start(). Otherwise the session in progress
   * (if any) is logged as skipped, and `mode` starts fresh. Used by Start on another timer's page.
   */
  startMode: (mode: ModeId) => void;
  toggleBreakDone: (id: string) => void;
  setBreakNote: (note: string) => void;
  /** The active task changed. While a focus session runs, this starts a new segment. */
  switchTask: () => void;
  setBreakActivity: (id: string | null) => void;
  /** Re-sync an untouched timer after the durations in settings change. */
  applyDurationChange: (previousMs: number) => void;
}

export type TimerStore = TimerState & TimerActions;

const freshSession = (mode: ModeId) => ({
  mode,
  pausedRemainingMs: durationMs(mode, getSettings()),
  endAt: null,
  startedAt: null,
  breakActivityId: null,
  breakDone: [] as string[],
  breakNote: "",
  segments: [],
  openSegment: null,
});

type TimerSnapshot = Pick<
  TimerState,
  "mode" | "startedAt" | "endAt" | "pausedRemainingMs" | "segments" | "openSegment" | "breakActivityId" | "breakDone" | "breakNote"
>;

/** Log the session in progress as skipped (if it was ever started). */
function logSkipped(s: TimerSnapshot): void {
  if (s.startedAt === null) return;
  const now = Date.now();
  const planned = durationMs(s.mode, getSettings());
  recordSession({
    mode: s.mode,
    status: "skipped",
    startedAt: s.startedAt,
    endedAt: now,
    plannedMs: planned,
    activeMs: planned - remainingMs(s.endAt, s.pausedRemainingMs, now),
    segments: closeSegment(s.segments, s.openSegment, now),
    breakActivityId: s.breakActivityId,
    breakDone: s.breakDone,
    breakNote: s.breakNote,
  });
}

function openSegmentNow(at: number): OpenSegment {
  const task = selectActiveTask(useTasksStore.getState());
  return { taskId: task?.id ?? null, taskTitle: task?.title ?? null, startedAt: at };
}

export const useTimerStore = create<TimerStore>()(
  persist(
    (set, get) => ({
      ...freshSession("focus"),
      focusDoneToday: 0,
      day: todayKey(),

      start: () => {
        const s = get();
        if (s.endAt !== null) return;
        const now = Date.now();
        set({
          endAt: now + s.pausedRemainingMs,
          startedAt: s.startedAt ?? now,
          openSegment: s.mode === "focus" ? openSegmentNow(now) : null,
        });
      },

      pause: () => {
        const s = get();
        if (s.endAt === null) return;
        const now = Date.now();
        set({
          pausedRemainingMs: remainingMs(s.endAt, 0, now),
          endAt: null,
          segments: closeSegment(s.segments, s.openSegment, now),
          openSegment: null,
        });
      },

      toggle: () => (get().endAt === null ? get().start() : get().pause()),

      reset: () => set(freshSession(get().mode)),

      setMode: (mode) => set(freshSession(mode)),

      switchTask: () => {
        const s = get();
        if (s.endAt === null || s.mode !== "focus") return;
        const now = Date.now();
        set({ segments: closeSegment(s.segments, s.openSegment, now), openSegment: openSegmentNow(now) });
      },

      complete: () => {
        const s = get();
        const settings = getSettings();
        // If the page was closed, the session really ended at endAt, not when we noticed.
        const endedAt = Math.min(Date.now(), s.endAt ?? Date.now());
        const planned = durationMs(s.mode, settings);

        const credited = recordSession({
          mode: s.mode,
          status: "completed",
          startedAt: s.startedAt ?? endedAt - planned,
          endedAt,
          plannedMs: planned,
          activeMs: planned,
          segments: closeSegment(s.segments, s.openSegment, endedAt),
          breakActivityId: s.breakActivityId,
          breakDone: s.breakDone,
          breakNote: s.breakNote,
        });

        let focusDoneToday = s.day === todayKey() ? s.focusDoneToday : 0;
        if (s.mode === "focus") {
          focusDoneToday += 1;
          if (credited) useTasksStore.getState().credit(credited.id);
        }

        if (settings.sound) playChime();
        if (settings.notifications) {
          showNotification(
            "Pomodoro",
            s.mode === "focus" ? "Focus session done. Time for a break." : "Break's over. Ready to focus?",
          );
        }

        const next = nextMode(s.mode, focusDoneToday, settings.longBreakInterval);
        set({ ...freshSession(next), focusDoneToday, day: todayKey() });

        const autoStart = MODES[next].kind === "work" ? settings.autoStartFocus : settings.autoStartBreaks;
        if (autoStart) get().start();
      },

      skip: () => {
        const s = get();
        logSkipped(s);
        set(freshSession(modeAfterSkip(s.mode)));
      },

      startMode: (mode) => {
        const s = get();
        if (mode !== s.mode) {
          logSkipped(s);
          set(freshSession(mode));
        }
        get().start();
      },

      setBreakActivity: (id) => set({ breakActivityId: id }),

      toggleBreakDone: (id) =>
        set((s) => ({ breakDone: s.breakDone.includes(id) ? s.breakDone.filter((x) => x !== id) : [...s.breakDone, id] })),

      setBreakNote: (note) => set({ breakNote: note }),

      applyDurationChange: (previousMs) => {
        const s = get();
        if (s.endAt === null && s.startedAt === null && s.pausedRemainingMs === previousMs) {
          set({ pausedRemainingMs: durationMs(s.mode, getSettings()) });
        }
      },
    }),
    {
      name: "pomodoro.timer",
      version: 3,
      // v2 added task segments, v3 the break log; fill in defaults for older saved state.
      migrate: (persisted) =>
        ({ segments: [], openSegment: null, breakDone: [], breakNote: "", ...(persisted as object) }) as unknown as TimerStore,
      partialize: ({ mode, pausedRemainingMs, endAt, startedAt, focusDoneToday, day, breakActivityId, breakDone, breakNote, segments, openSegment }) => ({
        mode, pausedRemainingMs, endAt, startedAt, focusDoneToday, day, breakActivityId, breakDone, breakNote, segments, openSegment,
      }),
    },
  ),
);

// Picking a different task mid-session splits the session's time between tasks.
useTasksStore.subscribe((state, prev) => {
  if (state.activeTaskId !== prev.activeTaskId) useTimerStore.getState().switchTask();
});

export const selectIsRunning = (s: TimerStore) => s.endAt !== null;
