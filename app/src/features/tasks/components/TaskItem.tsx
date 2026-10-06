import { useState } from "react";
import { useTasksStore, type Task } from "../tasksStore";
import { TaskEditor } from "./TaskEditor";
import styles from "./Tasks.module.css";

export function TaskItem({ task, active }: { task: Task; active: boolean }) {
  const { setActive, toggleFinished, remove } = useTasksStore.getState();
  const [editing, setEditing] = useState(false);
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const over = task.completed > task.estimate;
  const sessionsLeft = Math.max(0, task.estimate - task.completed);

  const onCheck = () => {
    // Finishing early is allowed, but ask first so a stray click can't cross a task out.
    if (!task.finished && sessionsLeft > 0) setConfirmingFinish(true);
    else toggleFinished(task.id);
  };

  return (
    <li className={`${styles.item} ${active ? styles.active : ""} ${task.finished ? styles.finished : ""}`}>
      <div className={styles.row}>
        <input
          type="checkbox"
          checked={task.finished}
          onChange={onCheck}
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

      {confirmingFinish && (
        <div className={styles.confirm} role="alert">
          <span>
            {task.completed} of {task.estimate} sessions done. Mark as finished anyway?
          </span>
          <span className={styles.confirmButtons}>
            <button className="btn-link" onClick={() => setConfirmingFinish(false)} autoFocus>
              Keep going
            </button>
            <button
              className="btn btn-soft"
              onClick={() => {
                toggleFinished(task.id);
                setConfirmingFinish(false);
              }}
            >
              Finish
            </button>
          </span>
        </div>
      )}

      {editing && <TaskEditor task={task} onDone={() => setEditing(false)} />}
    </li>
  );
}
