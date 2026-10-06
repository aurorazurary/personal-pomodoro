// Electron main process: wraps the built web app (dist/) in a desktop window.
//
// The app is served from a custom "app://pomodoro" origin instead of file://, because:
// - React Router needs real paths (/focus, /history…) with an index.html fallback;
// - browser storage (localStorage, IndexedDB) and permissions are tied to a stable origin;
// - a "secure" origin keeps APIs like the File System Access API (backup file) available.
const { app, BrowserWindow, Menu, net, protocol, session, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const SCHEME = "app";
const HOST = "pomodoro";
const ORIGIN = `${SCHEME}://${HOST}`;
const DIST = path.join(__dirname, "..", "dist");

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

// One instance only: two windows would each run a timer and log sessions twice.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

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

function createWindow() {
  const win = new BrowserWindow({
    width: 560,
    height: 900,
    minWidth: 380,
    minHeight: 560,
    title: "Pomodoro",
    backgroundColor: "#f2f6f8",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Keep the timer ticking on time while the window is minimised or hidden.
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

  void win.loadURL(`${ORIGIN}/`);
  return win;
}

app.on("second-instance", () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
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
  createWindow();
});

app.on("window-all-closed", () => app.quit());
