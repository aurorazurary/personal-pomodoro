import { useSettingsStore } from "@/features/settings/settingsStore";
import { estimateRemaining } from "../estimate";
import { useTasksStore } from "../tasksStore";
import { TaskForm } from "./TaskForm";
import { TaskItem } from "./TaskItem";
import styles from "./Tasks.module.css";

export function TaskPanel() {
  const tasks = useTasksStore((s) => s.tasks);
  const activeId = useTasksStore((s) => s.activeTaskId);
  const clearFinished = useTasksStore((s) => s.clearFinished);
  const settings = useSettingsStore((s) => s.settings);

  const { sessionsLeft, minutesLeft } = estimateRemaining(tasks, settings.focus, settings.short);
  const finishAt = new Date(Date.now() + minutesLeft * 60_000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <section className="card">
      <div className={styles.head}>
        <h2>Tasks</h2>
        {tasks.some((t) => t.finished) && (
          <button className="btn-link" onClick={clearFinished}>
            Clear finished
          </button>
        )}
      </div>

      <TaskForm />

      {tasks.length === 0 ? (
        <p className={styles.empty}>No tasks yet. Add one and estimate how many sessions it needs.</p>
      ) : (
        <ul className={styles.list}>
          {tasks.map((t) => (
            <TaskItem key={t.id} task={t} active={t.id === activeId} />
          ))}
        </ul>
      )}

      {sessionsLeft > 0 && (
        <p className={styles.summary}>
          {sessionsLeft} session{sessionsLeft > 1 ? "s" : ""} left · done around {finishAt}
        </p>
      )}
    </section>
  );
}
