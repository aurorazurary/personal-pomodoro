import { useState, type FormEvent } from "react";
import { renamePlace } from "../renamePlace";
import styles from "./PlaceNameEditor.module.css";

interface Props {
  id: string;
  name: string;
  onDone: () => void;
}

/** Inline rename box: Enter saves, Escape cancels. Shows why a name was rejected (e.g. taken). */
export function PlaceNameEditor({ id, name, onDone }: Props) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (value.trim() === name) return onDone();
    setSaving(true);
    const problem = await renamePlace(id, value);
    setSaving(false);
    if (problem) setError(problem);
    else onDone();
  };

  return (
    <form className={styles.editor} onSubmit={save} onKeyDown={(e) => e.key === "Escape" && onDone()}>
      <input
        className="input"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        maxLength={80}
        aria-label="Place name"
        aria-invalid={error !== null}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
      />
      <button type="submit" className="btn btn-primary" disabled={saving}>
        Save
      </button>
      <button type="button" className="btn-link" onClick={onDone}>
        Cancel
      </button>
      {error && <p className={styles.error}>{error}</p>}
    </form>
  );
}
