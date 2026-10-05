import { useNavigate } from "react-router";
import { MODE_ORDER, MODES, type ModeId } from "../modes";
import { useTimerStore } from "../timerStore";
import styles from "./ModeTabs.module.css";

export function ModeTabs({ current }: { current: ModeId }) {
  const navigate = useNavigate();
  const setMode = useTimerStore((s) => s.setMode);

  const select = (id: ModeId) => {
    if (id === current) return;
    setMode(id);
    navigate(MODES[id].path);
  };

  return (
    <div className={styles.tabs} role="tablist" aria-label="Timer mode">
      {MODE_ORDER.map((id) => (
        <button
          key={id}
          role="tab"
          aria-selected={id === current}
          className={id === current ? styles.active : undefined}
          onClick={() => select(id)}
        >
          {MODES[id].label}
        </button>
      ))}
    </div>
  );
}
