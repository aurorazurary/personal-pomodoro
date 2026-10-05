// Pure timer rules, kept free of React and storage so they are easy to test.
import type { ModeId } from "./modes";

/**
 * Mode that follows `current`.
 * @param focusDoneToday focus sessions completed so far, including the one that just ended.
 */
export function nextMode(current: ModeId, focusDoneToday: number, longBreakInterval: number): ModeId {
  if (current !== "focus") return "focus";
  return focusDoneToday > 0 && focusDoneToday % longBreakInterval === 0 ? "long" : "short";
}

/**
 * Mode after skipping. A skipped focus session doesn't count, so it never earns a long break:
 * skipping focus always goes to a short break, and skipping any break returns to focus.
 */
export function modeAfterSkip(current: ModeId): ModeId {
  return current === "focus" ? "short" : "focus";
}

export function remainingMs(endAt: number | null, pausedRemainingMs: number, now: number): number {
  return endAt === null ? pausedRemainingMs : Math.max(0, endAt - now);
}
