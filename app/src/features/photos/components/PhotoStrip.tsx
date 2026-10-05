import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { photoRepository } from "../photoRepository";
import type { PhotoView } from "../usePhotos";
import styles from "./PhotoStrip.module.css";

/** Hidden file input + busy state for adding photos to a study session. */
function useAddPhotos(studySessionId: string) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])].filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    try {
      for (const f of files) await photoRepository.add(studySessionId, f);
    } finally {
      setBusy(false);
    }
  };

  const fileInput = <input ref={input} type="file" accept="image/*" multiple hidden onChange={onChange} />;
  return { pick: () => input.current?.click(), busy, fileInput };
}

/** Compact camera button, shown when a study session has no photos yet. */
export function AddPhotoButton({ studySessionId }: { studySessionId: string }) {
  const { pick, busy, fileInput } = useAddPhotos(studySessionId);
  return (
    <>
      <button className={styles.iconButton} onClick={pick} disabled={busy} aria-label="Add photo" title="Add photo">
        <CameraIcon />
      </button>
      {fileInput}
    </>
  );
}

/** Thumbnails for a study session that has photos, with a small add tile at the end. */
export function PhotoStrip({ studySessionId, photos }: { studySessionId: string; photos: PhotoView[] }) {
  const { pick, busy, fileInput } = useAddPhotos(studySessionId);
  const [viewing, setViewing] = useState<string | null>(null);
  const viewed = photos.find((p) => p.id === viewing);

  useEffect(() => {
    if (!viewing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setViewing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewing]);

  return (
    <div className={styles.strip}>
      {photos.map((p) => (
        <div key={p.id} className={styles.thumb}>
          <button className={styles.open} onClick={() => setViewing(p.id)} aria-label={`View ${p.name}`}>
            <img src={p.url} alt={p.name} loading="lazy" />
          </button>
          <button
            className={styles.remove}
            onClick={() => window.confirm("Remove this photo?") && void photoRepository.remove(p.id)}
            aria-label={`Remove ${p.name}`}
          >
            ✕
          </button>
        </div>
      ))}
      <button className={styles.add} onClick={pick} disabled={busy} aria-label="Add another photo" title="Add photo">
        +
      </button>
      {fileInput}

      {viewed && (
        <div className={styles.lightbox} role="dialog" aria-label={viewed.name} onClick={() => setViewing(null)}>
          <img src={viewed.url} alt={viewed.name} />
        </div>
      )}
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
