import { useState } from "react";
import {
  getNotificationPermission,
  requestNotificationPermission,
  showNotification,
  type NotifyPermission,
} from "@/lib/notify";
import styles from "./SettingsDialog.module.css";

interface Props {
  checked: boolean;
  onChange: (on: boolean) => void;
}

const HELP: Partial<Record<NotifyPermission, string>> = {
  denied:
    "Notifications are blocked for this site. In Edge: click the lock icon left of the address bar → Permissions for this site → Notifications → Allow, then reload.",
  default:
    "The browser didn't show (or you dismissed) the permission prompt. In Edge, look for a bell icon with a cross at the right of the address bar and choose Allow.",
  unsupported: "This browser doesn't support desktop notifications.",
};

/** Notification toggle that asks for permission the moment it's ticked and explains what to do if blocked. */
export function NotificationSetting({ checked, onChange }: Props) {
  const [permission, setPermission] = useState(getNotificationPermission);
  const [asked, setAsked] = useState(false);

  const toggle = async (on: boolean) => {
    if (!on) return onChange(false);
    const result = await requestNotificationPermission();
    setPermission(result);
    setAsked(true);
    onChange(result === "granted");
  };

  const help = permission !== "granted" && (asked || permission !== "default") ? HELP[permission] : null;

  return (
    <div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={checked && permission === "granted"}
          onChange={(e) => void toggle(e.target.checked)}
          disabled={permission === "unsupported"}
        />
        Desktop notification when a timer ends
      </label>
      {permission === "granted" && checked && (
        <p className={styles.hint}>
          Allowed.{" "}
          <button
            type="button"
            className="btn-link"
            onClick={() => showNotification("Pomodoro", "Test notification. You'll see this when a timer ends.")}
          >
            Send a test
          </button>{" "}
          If nothing appears, check Windows Settings → System → Notifications (Microsoft Edge on, Do not disturb off).
          Keep the app open in a tab for it to notify you.
        </p>
      )}
      {help && <p className={styles.warn}>{help}</p>}
    </div>
  );
}
