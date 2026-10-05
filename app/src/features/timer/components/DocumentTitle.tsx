import { useEffect } from "react";
import { formatClock } from "@/lib/format";
import { useRemaining } from "../hooks/useRemaining";
import { MODES } from "../modes";
import { selectIsRunning, useTimerStore } from "../timerStore";

/** Shows the countdown in the browser tab while running. Isolated so its ticks don't re-render the page. */
export function DocumentTitle() {
  const mode = useTimerStore((s) => s.mode);
  const running = useTimerStore(selectIsRunning);
  const remaining = useRemaining();

  useEffect(() => {
    document.title = running ? `${formatClock(remaining)} · ${MODES[mode].label}` : "Pomodoro";
  }, [running, remaining, mode]);

  return null;
}
