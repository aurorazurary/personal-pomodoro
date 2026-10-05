import { useState, type FormEvent } from "react";
import { useTasksStore } from "../tasksStore";
import styles from "./Tasks.module.css";

export function TaskForm() {
  const add = useTasksStore((s) => s.add);
  const [title, setTitle] = useState("");
  const [estimate, setEstimate] = useState(1);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    add(trimmed, Math.min(20, Math.max(1, estimate || 1)));
    setTitle("");
    setEstimate(1);
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <input
        className="input"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="What are you working on?"
        maxLength={120}
        aria-label="Task title"
      />
      <label className={styles.estimate}>
        <span>Sessions</span>
        <input
          className="input"
          type="number"
          min={1}
          max={20}
          value={estimate}
          onChange={(e) => setEstimate(Number(e.target.value))}
        />
      </label>
      <button className="btn btn-primary" type="submit">
        Add
      </button>
    </form>
  );
}
