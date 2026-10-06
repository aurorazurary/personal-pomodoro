// Preload: the only bridge between the page and Electron. Exposes a tiny, fixed API as
// `window.pomodoroDesktop` (see src/lib/desktop.ts); the page gets no Node or Electron access.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pomodoroDesktop", {
  /** { mode: "Focus", clock: "12:34", running: true, progress: 0..1 or -1 when idle } */
  setTimerStatus: (status) => ipcRenderer.send("timer:status", status),
  /** Called when "Start/Pause timer" is chosen in the tray menu. Returns an unsubscribe function. */
  onToggleTimer: (callback) => {
    const handler = () => callback();
    ipcRenderer.on("timer:toggle", handler);
    return () => ipcRenderer.removeListener("timer:toggle", handler);
  },
  /** Settings → "Keep running in the tray when closed". */
  setCloseToTray: (on) => ipcRenderer.send("settings:closeToTray", Boolean(on)),
});
