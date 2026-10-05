import { useEffect } from "react";
import { useTimerStore } from "../timerStore";

/**
 * Fires `complete()` when the running session reaches its end time.
 * Mounted once in the app layout so sessions finish whichever page is open.
 */
export function useTimerTicker(): void {
  const endAt = useTimerStore((s) => s.endAt);

  useEffect(() => {
    if (endAt === null) return;
    const check = () => {
      if (Date.now() >= endAt) useTimerStore.getState().complete();
    };
    check();
    const id = setInterval(check, 250);
    return () => clearInterval(id);
  }, [endAt]);
}
