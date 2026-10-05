import { remainingMs } from "../engine";
import { selectIsRunning, useTimerStore } from "../timerStore";
import { useNow } from "./useNow";

/** Live remaining time for the current session. */
export function useRemaining(): number {
  const running = useTimerStore(selectIsRunning);
  const endAt = useTimerStore((s) => s.endAt);
  const paused = useTimerStore((s) => s.pausedRemainingMs);
  const now = useNow(running);
  return remainingMs(endAt, paused, now);
}
