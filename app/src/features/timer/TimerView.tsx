import type { ReactNode } from "react";
import { Link } from "react-router";
import { formatClock } from "@/lib/format";
import { PlacePicker } from "@/features/places/components/PlacePicker";
import { useSettingsStore } from "@/features/settings/settingsStore";
import { selectActiveTask, useTasksStore } from "@/features/tasks/tasksStore";
import { ModeTabs } from "./components/ModeTabs";
import { TimerRing } from "./components/TimerRing";
import { TimerControls } from "./components/TimerControls";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useRemaining } from "./hooks/useRemaining";
import { durationMs, MODES, type ModeId } from "./modes";
import { selectIsRunning, useTimerStore } from "./timerStore";
import styles from "./TimerView.module.css";

interface Props {
  mode: ModeId;
  /** Mode-specific content under the controls, e.g. the task panel or break activities. */
  children?: ReactNode;
}

/**
 * Shared timer card. Each mode page wraps this and adds its own content.
 * If another mode's session is in progress, this page is a preview: the running session keeps
 * going, and Start here switches to this mode (logging the other session as skipped).
 */
export function TimerView({ mode, children }: Props) {
  const settings = useSettingsStore((s) => s.settings);
  const remaining = useRemaining();
  const timerMode = useTimerStore((s) => s.mode);
  const startedAt = useTimerStore((s) => s.startedAt);
  const running = useTimerStore(selectIsRunning);
  const focusDone = useTimerStore((s) => s.focusDoneToday);
  const activeTask = useTasksStore(selectActiveTask);
  const segments = useTimerStore((s) => s.segments);
  const openSegment = useTimerStore((s) => s.openSegment);

  const isCurrent = timerMode === mode;
  // Shortcuts act on the session in progress, so only on its own page.
  useKeyboardShortcuts(isCurrent);
  const otherInProgress = !isCurrent && startedAt !== null;
  const total = durationMs(mode, settings);

  // Tasks worked on earlier in this pomodoro (before a switch), with minutes.
  const earlier = new Map<string, { title: string; ms: number }>();
  if (isCurrent) {
    for (const seg of segments) {
      if (seg.taskId === openSegment?.taskId || seg.taskId === null) continue;
      const e = earlier.get(seg.taskId) ?? { title: seg.taskTitle ?? "", ms: 0 };
      e.ms += seg.endedAt - seg.startedAt;
      earlier.set(seg.taskId, e);
    }
  }

  const caption = !isCurrent
    ? "Not started"
    : mode === "focus"
      ? `Session #${focusDone + 1} today`
      : `${focusDone} done today`;

  return (
    <>
      <section className={`card ${styles.timer}`}>
        <ModeTabs current={mode} />

        {otherInProgress && (
          <p className={styles.otherRunning} role="status">
            <span className={styles.otherDot} style={{ background: `var(--${timerMode})` }} aria-hidden="true" />
            {MODES[timerMode].label} is {running ? "running" : "paused"} · {formatClock(remaining)}
            <Link to={MODES[timerMode].path}>Back to it</Link>
          </p>
        )}

        <TimerRing remainingMs={isCurrent ? remaining : total} totalMs={total} caption={caption} />

        {isCurrent ? (
          <TimerControls isFresh={startedAt === null} />
        ) : (
          <PreviewControls mode={mode} otherInProgress={otherInProgress} />
        )}

        <div className={styles.place}>
          <PlacePicker />
        </div>
        {mode === "focus" && (
          <p className={styles.task}>
            {activeTask ? (
              <>
                Working on <strong>{activeTask.title}</strong>
              </>
            ) : (
              "Pick a task below to track sessions against it"
            )}
          </p>
        )}
        {mode === "focus" && earlier.size > 0 && (
          <p className={styles.earlier}>
            Earlier this session:{" "}
            {[...earlier.values()].map((e) => `${e.title} ${Math.max(1, Math.round(e.ms / 60_000))} min`).join(", ")}
          </p>
        )}
      </section>
      {children}
    </>
  );
}

/** Controls on a page whose mode isn't the timer's current mode. */
function PreviewControls({ mode, otherInProgress }: { mode: ModeId; otherInProgress: boolean }) {
  const startMode = useTimerStore((s) => s.startMode);
  const timerMode = useTimerStore((s) => s.mode);
  return (
    <div className={styles.preview}>
      <button className="btn btn-primary" onClick={() => startMode(mode)}>
        Start {MODES[mode].label.toLowerCase()}
      </button>
      {otherInProgress && (
        <p className={styles.previewNote}>
          This ends the current {MODES[timerMode].label.toLowerCase()} session (it's saved as skipped).
        </p>
      )}
    </div>
  );
}
