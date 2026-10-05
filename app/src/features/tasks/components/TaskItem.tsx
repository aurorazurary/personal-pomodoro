import { useState } from "react";
import { useTasksStore, type Task } from "../tasksStore";
import { TaskEditor } from "./TaskEditor";
import styles from "./Tasks.module.css";

export function TaskItem({ task, active }: { task: Task; active: boolean }) {
  const { setActive, toggleFinished, remove } = useTasksStore.getState();
  const [editing, setEditing] = useState(false);
  const over = task.completed > task.estimate;

  return (
    <li className={`${styles.item} ${active ? styles.active : ""} ${task.finished ? styles.finished : ""}`}>
      <div className={styles.row}>
        <input
          type="checkbox"
          checked={task.finished}
          onChange={() => toggleFinished(task.id)}
          aria-label={`Mark "${task.title}" finished`}
        />
        <button
          className={styles.title}
          onClick={() => setActive(active ? null : task.id)}
          aria-pressed={active}
          title={active ? "Active task" : "Switch to this task (works mid-session too)"}
        >
          {task.title}
        </button>
        <button
          className={`${styles.count} ${over ? styles.over : ""} ${editing ? styles.countOpen : ""}`}
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
          title="Sessions done / estimated. Click to edit."
        >
          {task.completed}/{task.estimate}
        </button>
        <button className={styles.remove} onClick={() => remove(task.id)} aria-label={`Delete "${task.title}"`}>
          ✕
        </button>
      </div>
      {editing && <TaskEditor task={task} onDone={() => setEditing(false)} />}
    </li>
  );
}
