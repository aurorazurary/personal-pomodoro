import { useEffect } from "react";
import { desktop } from "@/lib/desktop";
import { formatClock } from "@/lib/format";
import { useSettingsStore } from "@/features/settings/settingsStore";
import { useRemaining } from "@/features/timer/hooks/useRemaining";
import { durationMs, MODES } from "@/features/timer/modes";
import { selectIsRunning, useTimerStore } from "@/features/timer/timerStore";

/**
 * Desktop app only (renders nothing in a browser): keeps the tray tooltip/menu and the taskbar
 * progress bar in sync with the timer, applies the close-to-tray setting, and lets the tray menu
 * start/pause the timer. Mounted once in the app layout.
 */
export function DesktopSync() {
  return desktop ? <Sync /> : null;
}

function Sync() {
  const mode = useTimerStore((s) => s.mode);
  const running = useTimerStore(selectIsRunning);
  const started = useTimerStore((s) => s.startedAt !== null);
  const settings = useSettingsStore((s) => s.settings);
  const remaining = useRemaining();
  const clock = formatClock(remaining);
  const total = durationMs(mode, settings);
  // Whole-percent steps so the taskbar isn't updated four times a second.
  const percent = started ? Math.round((1 - remaining / total) * 100) : -1;

  useEffect(() => {
    desktop!.setTimerStatus({ mode: MODES[mode].label, clock, running, progress: percent < 0 ? -1 : percent / 100 });
  }, [mode, clock, running, percent]);

  useEffect(() => desktop!.onToggleTimer(() => useTimerStore.getState().toggle()), []);

  useEffect(() => {
    desktop!.setCloseToTray(settings.closeToTray);
  }, [settings.closeToTray]);

  return null;
}
