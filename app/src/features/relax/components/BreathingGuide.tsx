import { useEffect, useState } from "react";
import type { BreathPhase } from "../activities";
import styles from "./BreathingGuide.module.css";

/** Circle that grows and shrinks in time with the breathing pattern. */
export function BreathingGuide({ pattern }: { pattern: BreathPhase[] }) {
  const [running, setRunning] = useState(false);
  const [index, setIndex] = useState(0);
  const [cycles, setCycles] = useState(0);

  useEffect(() => {
    setRunning(false);
    setIndex(0);
    setCycles(0);
  }, [pattern]);

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => {
      const next = (index + 1) % pattern.length;
      if (next === 0) setCycles((c) => c + 1);
      setIndex(next);
    }, pattern[index].seconds * 1000);
    return () => clearTimeout(id);
  }, [running, index, pattern]);

  const phase = pattern[index];
  const scale = running ? phase.scale : 0.5;

  return (
    <div className={styles.guide}>
      <div className={styles.stage}>
        <div
          className={styles.circle}
          style={{ transform: `scale(${scale})`, transitionDuration: running ? `${phase.seconds}s` : "0.6s" }}
        />
        <span className={styles.label} aria-live="polite">
          {running ? phase.label : "Ready"}
        </span>
      </div>
      <div className={styles.footer}>
        <button className="btn btn-primary" onClick={() => setRunning((r) => !r)}>
          {running ? "Stop" : "Start breathing"}
        </button>
        {cycles > 0 && <span className={styles.cycles}>{cycles} breaths</span>}
      </div>
    </div>
  );
}
