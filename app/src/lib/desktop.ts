/**
 * Bridge to the Electron desktop app (exposed by electron/preload.cjs). `null` in a normal browser,
 * so every caller must handle "not on desktop".
 */
export interface DesktopBridge {
  setTimerStatus(status: { mode: string; clock: string; running: boolean; progress: number }): void;
  onToggleTimer(callback: () => void): () => void;
  setCloseToTray(on: boolean): void;
}

declare global {
  interface Window {
    pomodoroDesktop?: DesktopBridge;
  }
}

export const desktop: DesktopBridge | null = typeof window !== "undefined" ? (window.pomodoroDesktop ?? null) : null;
