import { useEffect, useRef, useState, type FormEvent } from "react";
import { selectCurrentPlace, usePlacesStore } from "../placesStore";
import { PlaceNameEditor } from "./PlaceNameEditor";
import styles from "./PlacePicker.module.css";

/** Compact "where am I" switcher. The chosen place is saved with each session. */
export function PlacePicker() {
  const places = usePlacesStore((s) => s.places);
  const current = usePlacesStore(selectCurrentPlace);
  const { add, remove, select } = usePlacesStore.getState();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // Escape first cancels a rename (handled by the editor), then closes the menu.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !renamingId && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, renamingId]);

  const choose = (id: string | null) => {
    select(id);
    setOpen(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    add(trimmed);
    setName("");
    setOpen(false);
  };

  return (
    <div className={styles.root} ref={root}>
      <button
        className={`${styles.trigger} ${current ? "" : styles.unset}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <PinIcon />
        {current ? current.name : "Set location"}
        <span className={styles.caret} aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className={styles.menu}>
          <ul role="listbox" aria-label="Saved places">
            {places.map((p) =>
              p.id === renamingId ? (
                <li key={p.id} className={styles.renaming}>
                  <PlaceNameEditor id={p.id} name={p.name} onDone={() => setRenamingId(null)} />
                </li>
              ) : (
                <li key={p.id} className={styles.option}>
                  <button
                    role="option"
                    aria-selected={p.id === current?.id}
                    className={p.id === current?.id ? styles.selected : undefined}
                    onClick={() => choose(p.id)}
                  >
                    {p.name}
                  </button>
                  <button className={styles.remove} onClick={() => setRenamingId(p.id)} aria-label={`Rename ${p.name}`} title="Rename">
                    ✎
                  </button>
                  <button className={styles.remove} onClick={() => remove(p.id)} aria-label={`Remove ${p.name}`} title="Remove">
                    ✕
                  </button>
                </li>
              ),
            )}
            {current && (
              <li className={styles.option}>
                <button role="option" aria-selected={false} className={styles.none} onClick={() => choose(null)}>
                  Don't record location
                </button>
              </li>
            )}
          </ul>
          <form className={styles.add} onSubmit={submit}>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Add a place, e.g. COM1 library"
              maxLength={80}
              autoFocus={places.length === 0}
              aria-label="New place name"
            />
            <button className="btn btn-primary" type="submit">
              Add
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function PinIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}
