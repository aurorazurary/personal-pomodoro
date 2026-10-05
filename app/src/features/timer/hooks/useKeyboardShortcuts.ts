import { useEffect } from "react";
import { useTimerStore } from "../timerStore";

/** Space = start/pause, R = reset, S = skip. Ignored while typing or when a dialog is open. */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const timer = useTimerStore.getState();
      if (e.code === "Space") {
        if (target.closest("button, a")) return; // let the focused control handle Space itself
        e.preventDefault();
        timer.toggle();
      } else if (e.key.toLowerCase() === "r") timer.reset();
      else if (e.key.toLowerCase() === "s") timer.skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
