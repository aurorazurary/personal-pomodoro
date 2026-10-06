// Electron main process: wraps the built web app (dist/) in a desktop window.
//
// The app is served from a custom "app://pomodoro" origin instead of file://, because:
// - React Router needs real paths (/focus, /history…) with an index.html fallback;
// - browser storage (localStorage, IndexedDB) and permissions are tied to a stable origin;
// - a "secure" origin keeps APIs like the File System Access API (backup file) available.
//
// System tray: closing the window hides it to the tray (notification area) so the timer keeps
// running; the tray icon shows the countdown and can reopen the window, start/pause, or quit.
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, net, protocol, session, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const SCHEME = "app";
const HOST = "pomodoro";
const ORIGIN = `${SCHEME}://${HOST}`;
const DIST = path.join(__dirname, "..", "dist");
const ICON = path.join(__dirname, "..", "build", "icon.png");

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

// One instance only: two windows would each run a timer and log sessions twice.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

/** @type {BrowserWindow | null} */
let win = null;
/** @type {Tray | null} */
let tray = null;
let quitting = false;
/** Mirrors Settings → "Keep running in the tray when closed" (sent by the page). */
let closeToTray = true;
let trayHintShown = false;
/** Latest timer status from the page: { mode, clock, running, progress } */
let status = { mode: "Focus", clock: "", running: false, progress: -1 };

/** Serve files from dist/, falling back to index.html for app routes (SPA). */
function serveApp() {
  protocol.handle(SCHEME, async (request) => {
    const { pathname } = new URL(request.url);
    const relative = decodeURIComponent(pathname).replace(/^\/+/, "");
    const file = path.normalize(path.join(DIST, relative));
    const inside = file.startsWith(DIST + path.sep);
    const hasExtension = path.extname(relative) !== "";
    const target = inside && hasExtension ? file : path.join(DIST, "index.html");
    return net.fetch(pathToFileURL(target).toString());
  });
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function createWindow() {
  win = new BrowserWindow({
    width: 560,
    height: 900,
    minWidth: 380,
    minHeight: 560,
    title: "Pomodoro",
    backgroundColor: "#f2f6f8",
    autoHideMenuBar: true,
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Keep the timer ticking on time while the window is minimised or hidden in the tray.
      backgroundThrottling: false,
    },
  });

  // Links like research citations open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(ORIGIN)) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });

  // Close button hides to the tray instead of quitting (unless turned off in Settings).
  win.on("close", (event) => {
    if (quitting || !closeToTray) return;
    event.preventDefault();
    win.hide();
    if (!trayHintShown && tray) {
      trayHintShown = true;
      tray.displayBalloon({
        iconType: "info",
        title: "Pomodoro is still running",
        content: "The timer keeps going in the tray. Click the icon to open it, or right-click → Quit.",
      });
    }
  });
  win.on("closed", () => {
    win = null;
  });

  void win.loadURL(`${ORIGIN}/`);
}

function trayTooltip() {
  if (!status.clock) return "Pomodoro";
  return `Pomodoro · ${status.mode} ${status.clock}${status.running ? "" : " (paused)"}`;
}

function rebuildTrayMenu() {
  if (!tray) return;
  tray.setToolTip(trayTooltip());
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: trayTooltip(), enabled: false },
      { type: "separator" },
      { label: "Open Pomodoro", click: showWindow },
      {
        label: status.running ? "Pause timer" : "Start timer",
        click: () => win?.webContents.send("timer:toggle"),
      },
      { type: "separator" },
      {
        label: "Quit",
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function createTray() {
  const image = nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
  tray = new Tray(image);
  tray.on("click", showWindow);
  rebuildTrayMenu();
}

// Messages from the page (see electron/preload.cjs and src/lib/desktop.ts).
ipcMain.on("timer:status", (_event, next) => {
  const changedLabel = next.running !== status.running || next.mode !== status.mode;
  status = next;
  if (tray) {
    tray.setToolTip(trayTooltip());
    if (changedLabel) rebuildTrayMenu();
  }
  // Progress bar on the taskbar button: normal while running, paused (yellow) while paused, none when idle.
  win?.setProgressBar(status.progress, { mode: status.progress < 0 ? "none" : status.running ? "normal" : "paused" });
});
ipcMain.on("settings:closeToTray", (_event, on) => {
  closeToTray = Boolean(on);
});

app.on("second-instance", showWindow);
app.on("before-quit", () => {
  quitting = true;
});

app.whenReady().then(() => {
  // Toast notifications on Windows need an app id matching the installer's appId.
  app.setAppUserModelId("com.aurorazurary.pomodoro");
  Menu.setApplicationMenu(null);

  // The app only asks for these; deny anything else by default.
  const allowed = new Set(["notifications", "geolocation", "fileSystem", "clipboard-sanitized-write"]);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.has(permission)));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));

  serveApp();
  createTray();
  createWindow();
});

// Only reached when close-to-tray is off (or on quit): then closing the window quits the app.
app.on("window-all-closed", () => app.quit());
