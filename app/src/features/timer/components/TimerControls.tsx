import { selectIsRunning, useTimerStore } from "../timerStore";
import styles from "./TimerControls.module.css";

export function TimerControls({ isFresh }: { isFresh: boolean }) {
  const running = useTimerStore(selectIsRunning);
  const { toggle, reset, skip } = useTimerStore.getState();

  return (
    <div className={styles.controls}>
      <button className="btn btn-soft" onClick={reset} title="Reset (R)">
        Reset
      </button>
      <button className={`btn btn-primary ${styles.main}`} onClick={toggle} title="Start / pause (Space)">
        {running ? "Pause" : isFresh ? "Start" : "Resume"}
      </button>
      <button className="btn btn-soft" onClick={skip} title="Skip to next (S)">
        Skip
      </button>
    </div>
  );
}
