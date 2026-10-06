import { useNavigate } from "react-router";
import { MODE_ORDER, MODES, type ModeId } from "../modes";
import { selectIsRunning, useTimerStore } from "../timerStore";
import styles from "./ModeTabs.module.css";

/**
 * Tabs only navigate. Whether that switches the timer is decided by useModeRouteSync: it does when
 * nothing has been started, otherwise the other page is a preview and the session keeps going.
 */
export function ModeTabs({ current }: { current: ModeId }) {
  const navigate = useNavigate();
  const timerMode = useTimerStore((s) => s.mode);
  const inProgress = useTimerStore((s) => s.startedAt !== null);
  const running = useTimerStore(selectIsRunning);

  return (
    <div className={styles.tabs} role="tablist" aria-label="Timer mode">
      {MODE_ORDER.map((id) => {
        const live = inProgress && id === timerMode;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={id === current}
            className={id === current ? styles.active : undefined}
            onClick={() => id !== current && navigate(MODES[id].path)}
            title={live ? (running ? "Running" : "Paused") : undefined}
          >
            {MODES[id].label}
            {live && (
              <span
                className={`${styles.live} ${running ? styles.pulse : ""}`}
                style={{ background: `var(--${id})` }}
                aria-label={running ? "running" : "paused"}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
