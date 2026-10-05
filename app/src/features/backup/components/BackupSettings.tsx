import { useBackupStore } from "../backupStore";
import styles from "./Backup.module.css";

const timeFmt: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };

/** Settings section: choose/stop the backup file, back up now, storage status. Actions apply immediately. */
export function BackupSettings() {
  const b = useBackupStore();

  return (
    <div className={styles.settings}>
      {b.status === "unsupported" ? (
        <p className={styles.note}>
          Automatic backup files need Microsoft Edge or Google Chrome. Use <strong>Export JSON</strong> on the History
          page to save a copy instead.
        </p>
      ) : b.status === "off" ? (
        <>
          <p className={styles.note}>
            Keep a copy of everything (sessions, tasks, places, photos, settings) in a file on your computer. It updates
            automatically after each change, and survives clearing browser data.
          </p>
          <button type="button" className="btn btn-soft" onClick={() => void b.chooseFile()}>
            Choose backup file…
          </button>
        </>
      ) : (
        <>
          <p className={styles.fileLine}>
            <span className={`${styles.dot} ${styles[b.status]}`} aria-hidden="true" />
            <span>
              Backing up to <strong>{b.fileName}</strong>
              <br />
              <span className={styles.meta}>
                {b.saving
                  ? "Saving…"
                  : b.status === "needs-permission"
                    ? "Paused: allow access to keep backing up"
                    : b.status === "error"
                      ? b.error
                      : b.lastBackupAt
                        ? `Last saved ${new Date(b.lastBackupAt).toLocaleString([], timeFmt)}`
                        : "Not saved yet"}
              </span>
            </span>
          </p>
          <div className={styles.buttons}>
            {b.status === "needs-permission" ? (
              <button type="button" className="btn btn-primary" onClick={() => void b.allowAgain()}>
                Allow access
              </button>
            ) : (
              <button type="button" className="btn btn-soft" onClick={() => void b.backupNow()} disabled={b.saving}>
                Back up now
              </button>
            )}
            <button type="button" className="btn-link" onClick={() => void b.chooseFile()}>
              Change file
            </button>
            <button type="button" className="btn-link" onClick={() => void b.stop()}>
              Stop backing up
            </button>
          </div>
          <label className={styles.check}>
            <input type="checkbox" checked={b.includePhotos} onChange={(e) => b.setIncludePhotos(e.target.checked)} />
            Include photos (larger file)
          </label>
          <p className={styles.meta}>To restore, use History → Import and pick this file.</p>
        </>
      )}
      {b.persistentStorage !== null && (
        <p className={styles.meta}>
          Browser storage:{" "}
          {b.persistentStorage
            ? "kept permanently (won't be cleared when the disk is low)."
            : "may be cleared by the browser when the disk is low. A backup file protects against this."}
        </p>
      )}
    </div>
  );
}
