import type { ReactNode } from "react";
import { PlacePicker } from "@/features/places/components/PlacePicker";
import { useSettingsStore } from "@/features/settings/settingsStore";
import { selectActiveTask, useTasksStore } from "@/features/tasks/tasksStore";
import { ModeTabs } from "./components/ModeTabs";
import { TimerRing } from "./components/TimerRing";
import { TimerControls } from "./components/TimerControls";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useRemaining } from "./hooks/useRemaining";
import { durationMs, type ModeId } from "./modes";
import { useTimerStore } from "./timerStore";
import styles from "./TimerView.module.css";

interface Props {
  mode: ModeId;
  /** Mode-specific content under the controls, e.g. the task panel or break activities. */
  children?: ReactNode;
}

/** Shared timer card. Each mode page wraps this and adds its own content. */
export function TimerView({ mode, children }: Props) {
  useKeyboardShortcuts();
  const settings = useSettingsStore((s) => s.settings);
  const remaining = useRemaining();
  const startedAt = useTimerStore((s) => s.startedAt);
  const focusDone = useTimerStore((s) => s.focusDoneToday);
  const activeTask = useTasksStore(selectActiveTask);
  const segments = useTimerStore((s) => s.segments);
  const openSegment = useTimerStore((s) => s.openSegment);

  // Tasks worked on earlier in this pomodoro (before a switch), with minutes.
  const earlier = new Map<string, { title: string; ms: number }>();
  for (const seg of segments) {
    if (seg.taskId === openSegment?.taskId || seg.taskId === null) continue;
    const e = earlier.get(seg.taskId) ?? { title: seg.taskTitle ?? "", ms: 0 };
    e.ms += seg.endedAt - seg.startedAt;
    earlier.set(seg.taskId, e);
  }

  const caption = mode === "focus" ? `Session #${focusDone + 1} today` : `${focusDone} done today`;

  return (
    <>
      <section className={`card ${styles.timer}`}>
        <ModeTabs current={mode} />
        <TimerRing remainingMs={remaining} totalMs={durationMs(mode, settings)} caption={caption} />
        <TimerControls isFresh={startedAt === null} />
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
