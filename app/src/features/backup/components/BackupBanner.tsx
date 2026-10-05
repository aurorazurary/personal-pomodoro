import { useState } from "react";
import { useBackupStore } from "../backupStore";
import styles from "./Backup.module.css";

/**
 * After a browser restart the browser forgets write access to the backup file; asking again needs a
 * click, so this banner offers one. Dismissing hides it until the next app load.
 */
export function BackupBanner() {
  const status = useBackupStore((s) => s.status);
  const fileName = useBackupStore((s) => s.fileName);
  const allowAgain = useBackupStore((s) => s.allowAgain);
  const [dismissed, setDismissed] = useState(false);

  if (status !== "needs-permission" || dismissed) return null;
  return (
    <div className={styles.banner} role="status">
      <span>
        Backups to <strong>{fileName}</strong> are paused until you allow access.
      </span>
      <span className={styles.bannerButtons}>
        <button className="btn btn-primary" onClick={() => void allowAgain()}>
          Allow
        </button>
        <button className="btn-link" onClick={() => setDismissed(true)}>
          Later
        </button>
      </span>
    </div>
  );
}
