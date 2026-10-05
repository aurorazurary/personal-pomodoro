import { formatClock } from "@/lib/format";
import styles from "./TimerRing.module.css";

const RADIUS = 90;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface Props {
  remainingMs: number;
  totalMs: number;
  caption: string;
}

export function TimerRing({ remainingMs, totalMs, caption }: Props) {
  const fraction = totalMs > 0 ? remainingMs / totalMs : 0;
  return (
    <div className={styles.ring} role="timer" aria-live="off">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle className={styles.track} cx="100" cy="100" r={RADIUS} />
        <circle
          className={styles.progress}
          cx="100"
          cy="100"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
        />
      </svg>
      <div className={styles.inner}>
        <span className={styles.time}>{formatClock(remainingMs)}</span>
        <span className={styles.caption}>{caption}</span>
      </div>
    </div>
  );
}
