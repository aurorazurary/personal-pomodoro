import { useEffect, useRef, useState, type FormEvent } from "react";
import { desktop } from "@/lib/desktop";
import { getNotificationPermission } from "@/lib/notify";
import { durationMs } from "@/features/timer/modes";
import { useTimerStore } from "@/features/timer/timerStore";
import { useSettingsStore, type Settings } from "../settingsStore";
import { BackupSettings } from "@/features/backup/components/BackupSettings";
import { NotificationSetting } from "./NotificationSetting";
import styles from "./SettingsDialog.module.css";

interface Props {
  open: boolean;
  onClose: () => void;
}

const NUMBER_FIELDS: { key: keyof Pick<Settings, "focus" | "short" | "long" | "longBreakInterval">; label: string; max: number }[] = [
  { key: "focus", label: "Focus (min)", max: 180 },
  { key: "short", label: "Short break (min)", max: 60 },
  { key: "long", label: "Long break (min)", max: 120 },
  { key: "longBreakInterval", label: "Long break every", max: 12 },
];

const TOGGLES: { key: keyof Pick<Settings, "autoStartBreaks" | "autoStartFocus" | "sound">; label: string }[] = [
  { key: "autoStartBreaks", label: "Auto-start breaks" },
  { key: "autoStartFocus", label: "Auto-start focus sessions" },
  { key: "sound", label: "Chime when a timer ends" },
];

export function SettingsDialog({ open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setDraft(settings);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, settings]);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = (e: FormEvent) => {
    e.preventDefault();
    const timer = useTimerStore.getState();
    const previousMs = durationMs(timer.mode, settings);
    const next = { ...draft };
    for (const { key, max } of NUMBER_FIELDS) {
      next[key] = Math.min(max, Math.max(key === "longBreakInterval" ? 2 : 1, Math.round(next[key]) || settings[key]));
    }
    // Permission is requested when the box is ticked (NotificationSetting); never keep it on without it.
    next.notifications = next.notifications && getNotificationPermission() === "granted";
    update(next);
    timer.applyDurationChange(previousMs);
    onClose();
  };

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose}>
      <form onSubmit={save}>
        <h2>Settings</h2>

        <fieldset className={styles.group}>
          <legend>Timer</legend>
          <div className={styles.grid}>
            {NUMBER_FIELDS.map(({ key, label, max }) => (
              <label key={key} className={styles.field}>
                {label}
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={max}
                  value={draft[key]}
                  onChange={(e) => set(key, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          {TOGGLES.map(({ key, label }) => (
            <label key={key} className={styles.check}>
              <input type="checkbox" checked={draft[key]} onChange={(e) => set(key, e.target.checked)} />
              {label}
            </label>
          ))}
          <NotificationSetting checked={draft.notifications} onChange={(on) => set("notifications", on)} />
          {desktop && (
            <label className={styles.check}>
              <input type="checkbox" checked={draft.closeToTray} onChange={(e) => set("closeToTray", e.target.checked)} />
              Keep running in the system tray when the window is closed
            </label>
          )}
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Session log</legend>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={draft.recordCoordinates}
              onChange={(e) => set("recordCoordinates", e.target.checked)}
            />
            Also save my device location (coordinates) with each session
          </label>
          <p className={styles.hint}>
            Pick where you are from the location pin on the timer page. Everything is stored in this browser.
          </p>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Backup</legend>
          <BackupSettings />
        </fieldset>

        <div className={styles.actions}>
          <button type="button" className="btn btn-soft" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
