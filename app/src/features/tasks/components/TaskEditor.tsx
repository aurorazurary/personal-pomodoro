import { useState, type FormEvent } from "react";
import { useTasksStore, type Task } from "../tasksStore";
import styles from "./Tasks.module.css";

const MAX_SESSIONS = 50;
const clamp = (n: number, min: number) => Math.min(MAX_SESSIONS, Math.max(min, Math.round(n) || min));

/** Inline editor for a task's title, sessions done and estimate. */
export function TaskEditor({ task, onDone }: { task: Task; onDone: () => void }) {
  const update = useTasksStore((s) => s.update);
  const [title, setTitle] = useState(task.title);
  const [completed, setCompleted] = useState(task.completed);
  const [estimate, setEstimate] = useState(task.estimate);

  const save = (e: FormEvent) => {
    e.preventDefault();
    update(task.id, {
      title: title.trim() || task.title,
      completed: clamp(completed, 0),
      estimate: clamp(estimate, 1),
    });
    onDone();
  };

  return (
    <form className={styles.editor} onSubmit={save}>
      <label className={styles.editorTitle}>
        <span>Title</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus />
      </label>
      <Stepper label="Sessions done" value={completed} min={0} onChange={setCompleted} />
      <Stepper label="Estimated" value={estimate} min={1} onChange={setEstimate} />
      <div className={styles.editorActions}>
        <button type="button" className="btn-link" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save
        </button>
      </div>
    </form>
  );
}

function Stepper({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className={styles.stepper}>
      <span>{label}</span>
      <div className={styles.stepperControls}>
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Decrease ${label}`}>
          −
        </button>
        <input
          className="input"
          type="number"
          min={min}
          max={MAX_SESSIONS}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
        />
        <button type="button" onClick={() => onChange(Math.min(MAX_SESSIONS, value + 1))} disabled={value >= MAX_SESSIONS} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}
