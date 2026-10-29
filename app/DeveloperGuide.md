# Developer Guide: Personal Pomodoro

This guide explains how the app is put together: what each file does, how data flows and where it is stored, the main design decisions, and known limitations worth improving. For setup and a feature overview, see [README.md](README.md).

**Contents**

1. [Overview](#1-overview)
2. [Tech stack](#2-tech-stack)
3. [Architecture](#3-architecture)
4. [File-by-file reference](#4-file-by-file-reference)
5. [Data and storage](#5-data-and-storage)
6. [Key flows](#6-key-flows)
7. [UI and design system](#7-ui-and-design-system)
8. [External services and browser APIs](#8-external-services-and-browser-apis)
9. [Testing](#9-testing)
10. [Performance notes](#10-performance-notes)
11. [Known limitations and improvement ideas](#11-known-limitations-and-improvement-ideas)
12. [How to extend](#12-how-to-extend)
13. [Releasing a new version](#13-releasing-a-new-version)

---

## 1. Overview

A single-page web app that runs entirely in the browser, also packaged as a **Windows desktop app with Electron** (§4.0). There is **no backend server and no account**: all data lives on the user's machine.

Pages (one route each):

| Route | Page | What it shows |
|---|---|---|
| `/focus` | Focus | Timer + task list (estimates, editing, switching) |
| `/short-break` | Short break | Timer + evidence-based relaxation activities |
| `/long-break` | Long break | Timer + relaxation activities (different ordering) |
| `/history` | History | Study sessions per day (with photos) + raw timer log, export/import |
| `/places` | Places | Map of study places, pins shaded by completed focus sessions |

`/` and unknown URLs redirect to the current timer mode's page.

## 2. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Build / dev server | **Vite 8** | Fast dev server, simple config ([vite.config.ts](vite.config.ts)) |
| UI | **React 19** + **TypeScript (strict)** | Component model; types document the data shapes |
| Routing | **React Router 7** (`createBrowserRouter`) | One route per page; `/places` is lazy-loaded |
| State | **Zustand 5** (+ `persist` middleware) | Small global stores; `persist` saves them to localStorage |
| Durable log | **IndexedDB** via **idb** | Handles thousands of records and image blobs |
| Backup file | **File System Access API** (Edge/Chrome) | Auto-written JSON file outside the browser's storage |
| Map | **MapLibre GL** + **OpenFreeMap** vector tiles | Free, no API key; plain Positron/Dark styles |
| Styling | **CSS Modules** + global design tokens | Scoped component styles; one place for colours/fonts |
| Fonts | Fontsource (Fredoka, Nunito) | Self-hosted, no Google Fonts request |
| Tests | **Vitest** (+ fake-indexeddb) | Unit tests for pure logic and the repository |
| Desktop app | **Electron 44** + **electron-builder** | Windows installer and portable exe from the same build |

Scripts ([package.json](package.json)):

| Command | Does |
|---|---|
| `npm run dev` | Dev server on **http://localhost:5173** (port is pinned, see §5.4) |
| `npm test` | Run unit tests once |
| `npm run typecheck` | TypeScript check only |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build on port 5173 |
| `npm run demo:map` | Regenerate `test-data/map-demo.json` |
| `npm run desktop` | Build, then open the app in Electron |
| `npm run dist:win` | Build `release/Pomodoro-Setup-<v>.exe` + `Pomodoro-Portable-<v>.exe` |
| `npm run icon` | Regenerate `build/icon.png` |

## 3. Architecture

### 3.1 Layers

```mermaid
flowchart TD
  main[main.tsx] --> App[app/App.tsx<br/>router]
  App --> Layout[app/AppLayout.tsx<br/>header, nav, settings, ticker]
  Layout --> Pages[pages/*<br/>thin route components]
  Pages --> Features[features/*<br/>timer · tasks · relax · history · photos · places · settings · backup]
  Features --> Lib[lib/*<br/>framework-free helpers]
  Features --> Stores[(Zustand stores<br/>localStorage)]
  Features --> IDB[(IndexedDB<br/>sessions, photos)]
  Lib --> IDB
```

The same `dist/` build runs in two hosts:

- **Browser**: served by Vite (`npm run dev` / `npm run preview`) at `http://localhost:5173`.
- **Desktop**: `electron/main.cjs` opens a window and serves `dist/` from `app://pomodoro` (§4.0). The React code doesn't know or care which host it's in; there is no preload script or Node access in the page.

Dependency rules (kept so far; worth keeping):

- **pages** only compose features. They hold no logic.
- **features** may import from other features' stores/types and from `lib/`, never from `pages/`.
- **lib** is framework-free (no React stores, no feature imports), except `useColorScheme.ts` and `db.ts`, which imports feature *types* only.
- **Pure logic** (no React, no storage) lives in its own files so it can be unit-tested: `engine.ts`, `segments.ts`, `estimate.ts`, `studySessions.ts`, `placeStats.ts`, `format.ts`.

### 3.2 Where state lives

| State | Store / location | Persisted? |
|---|---|---|
| Timer (mode, end time, segments…) | `useTimerStore` | localStorage `pomodoro.timer` |
| Tasks + active task | `useTasksStore` | localStorage `pomodoro.tasks` |
| Settings | `useSettingsStore` | localStorage `pomodoro.settings` |
| Saved places (+ map position) | `usePlacesStore` | localStorage `pomodoro.places` |
| Session log | IndexedDB `sessions` + in-memory cache (`useSessions`) | IndexedDB |
| Photos | IndexedDB `photos` + in-memory cache (`usePhotos`) | IndexedDB |
| Backup file handle | IndexedDB `meta` (`backupFileHandle`) | IndexedDB |
| Backup preferences (include photos, last saved) | `useBackupStore` | localStorage `pomodoro.backup` |
| UI-only state (dialogs open, "Show older" count…) | React `useState` | No |

Small, frequently changing state is in localStorage (synchronous, easy). The growing log and binary photos are in IndexedDB.

## 4. File-by-file reference

Paths are relative to `app/`.

### 4.0 Desktop app (Electron)

| File | Role |
|---|---|
| [electron/main.cjs](electron/main.cjs) | Electron main process. Serves `dist/` from a custom **`app://pomodoro`** origin (standard + secure scheme, SPA fallback to `index.html`) so routing, storage and secure-context APIs work; single-instance lock (two windows would double-log sessions); `backgroundThrottling: false` so the timer stays on time when minimised or hidden; **system tray**: closing the window hides it (unless turned off in Settings), the tray icon's tooltip/menu shows the countdown and offers Open / Start-Pause / Quit, and the taskbar button shows session progress; external links open in the default browser; permission handler allows only notifications, geolocation and file system; Windows app id for toast notifications |
| [electron/preload.cjs](electron/preload.cjs) | The only page↔Electron bridge: exposes `window.pomodoroDesktop` with `setTimerStatus`, `onToggleTimer`, `setCloseToTray` (IPC channels `timer:status`, `timer:toggle`, `settings:closeToTray`). No Node access in the page |
| [src/lib/desktop.ts](src/lib/desktop.ts) | Typed access to that bridge; `null` in a normal browser |
| [src/features/desktop/DesktopSync.tsx](src/features/desktop/DesktopSync.tsx) | Desktop only: sends timer status (mode, clock, running, progress) to the tray/taskbar, applies the close-to-tray setting, and lets the tray menu start/pause the timer |
| [scripts/make-icon.mjs](scripts/make-icon.mjs) | Draws `build/icon.png` (512 px) with plain Node + zlib; electron-builder converts it to `.ico` |
| `build/icon.png` | App icon (blue disc with a white timer-ring arc) |
| `package.json` → `main`, `build` | Electron entry and electron-builder config: NSIS installer (per-user, choose folder, shortcuts) + portable exe, x64; only `dist/`, `electron/`, the icon and `package.json` are packed (`!node_modules`), so the app archive is ~1.7 MB |
| `release/` (git-ignored) | Build output |

Notes:

- The desktop origin `app://pomodoro` is a **different origin** from `http://localhost:5173`, so the desktop app has its own storage (in `%APPDATA%\personal-pomodoro`). Uninstalling keeps it.
- MapLibre's web worker must be bundled explicitly (`maplibre-gl-worker.mjs?worker&url` + `setWorkerUrl` in `PlaceMap.tsx`, `worker.format: "es"` in Vite). Without it, production builds (web and desktop) show an empty map.
- Not code-signed (SmartScreen warning). A signing certificate would remove it.

### 4.1 Root

| File | Role |
|---|---|
| [index.html](index.html) | HTML shell; mounts `#root` and loads `src/main.tsx` |
| [vite.config.ts](vite.config.ts) | Vite + Vitest config: `@` → `src` alias, **pinned port 5173 (`strictPort`)**, MapLibre excluded from dep pre-bundling and its worker built as an ES module (`worker.format: "es"`, see §4.0), chunk-size limit for the lazy map chunk; `preview` also pinned to 5173 |
| [tsconfig.json](tsconfig.json) | Strict TS, `@/*` path alias, Vite + Node types |
| [package.json](package.json) | Dependencies and scripts |
| [README.md](README.md) | User-facing overview, run instructions, export format, sources |
| `DeveloperGuide.md` | This file |
| [scripts/make-map-demo.mjs](scripts/make-map-demo.mjs) | Generates the demo export: ~580 pomodoros over 11 weeks at 7 places (one per session band + one unplaced); seeded PRNG so output is stable |
| [test-data/map-demo.json](test-data/map-demo.json) | The generated demo file (import via History → Import). All ids start with `demo-` |
| `../.claude/launch.json` | Dev-server configs for the Claude desktop preview (5173 main, 5199 throwaway test copy, 5198 production preview) |

### 4.2 `src/` entry and app shell

| File | Role |
|---|---|
| [src/main.tsx](src/main.tsx) | Entry: loads fonts, `tokens.css`, `global.css`, renders `<App/>` in StrictMode |
| [src/vite-env.d.ts](src/vite-env.d.ts) | Vite type references (CSS modules, `import.meta`) |
| [src/app/App.tsx](src/app/App.tsx) | Route table. All pages nest under `AppLayout`; a pathless child route carries the `errorElement`. `/places` is `lazy()`-loaded |
| [src/app/AppLayout.tsx](src/app/AppLayout.tsx) | Header (brand, nav, Settings button), `<Outlet/>`, `SettingsDialog`. Mounts app-wide hooks: `useTimerTicker`, `useModeRouteSync`, `useAutoBackup`, `<DocumentTitle/>`, `<DesktopSync/>`, `<BackupBanner/>`; sets `<html data-mode>` for theme colours (the timer page being viewed, else the running mode) |
| [src/app/RouteError.tsx](src/app/RouteError.tsx) | Friendly error card with Reload; detects "stale bundle" errors after an update |
| `src/app/AppLayout.module.css` | Shell layout styles |

### 4.3 `src/pages/`

Thin wrappers; each composes `TimerView` or a feature view.

| File | Composes |
|---|---|
| [FocusPage.tsx](src/pages/FocusPage.tsx) | `TimerView mode="focus"` + `TaskPanel` |
| [ShortBreakPage.tsx](src/pages/ShortBreakPage.tsx) | `TimerView mode="short"` + `RelaxPanel` (activities + break log) |
| [LongBreakPage.tsx](src/pages/LongBreakPage.tsx) | `TimerView mode="long"` + `RelaxPanel` (activities + break log) |
| [HistoryPage.tsx](src/pages/HistoryPage.tsx) | `HistoryView` |
| [PlacesPage.tsx](src/pages/PlacesPage.tsx) | `PlacesView` (lazy chunk, includes MapLibre) |

### 4.4 `src/features/timer/`

| File | Role |
|---|---|
| [modes.ts](src/features/timer/modes.ts) | **Mode registry** (`focus`, `short`, `long`): label, route path, which setting holds its duration, work/break kind. `modeFromPath`, `durationMs` |
| [engine.ts](src/features/timer/engine.ts) | Pure rules: `nextMode` (long break every N focus sessions), `modeAfterSkip`, `remainingMs` |
| [segments.ts](src/features/timer/segments.ts) | Pure helpers for **task segments** inside a focus session: close a segment, convert to ISO/minutes, sum per task, pick the task to credit (most time) |
| [timerStore.ts](src/features/timer/timerStore.ts) | **The timer state machine** (Zustand, persisted). Actions: `start`, `pause`, `toggle`, `reset`, `setMode`, `complete`, `skip`, `startMode` (start another mode, logging the session in progress as skipped), `switchTask`, `setBreakActivity`, `toggleBreakDone`, `setBreakNote`, `applyDurationChange`. Subscribes to the tasks store so changing the active task mid-session splits time |
| [TimerView.tsx](src/features/timer/TimerView.tsx) | Shared timer card used by all three mode pages: tabs, ring, controls, location picker, current task, "earlier this session". If another mode's session is in progress the page is a **preview**: "Focus is running · 12:34 · Back to it" bar, full-duration ring, and a "Start <mode>" button (`startMode`) that says it ends the running session; keyboard shortcuts are off on preview pages (§6.8) |
| `hooks/useNow.ts` | Re-renders every 250 ms while active; returns `Date.now()` |
| `hooks/useRemaining.ts` | Live remaining ms for the current session |
| `hooks/useTimerTicker.ts` | App-wide: calls `complete()` when `endAt` is reached (works on any page) |
| `hooks/useModeRouteSync.ts` | URL ↔ timer mode: opening a timer page switches the mode only if no session has been started; when the mode changes by itself (complete/skip/startMode) the app follows to that page (§6.8) |
| `hooks/useKeyboardShortcuts.ts` | `useKeyboardShortcuts(enabled)`: only enabled on the page of the session in progress. Space = start/pause, R = reset, S = skip (ignored in text fields/dialogs). Tracks which control was focused by mouse/touch: Space only operates a control reached with Tab; otherwise it's the timer shortcut, so a clicked checkbox or button can't be triggered by a later Space (see §6.7) |
| `components/ModeTabs.tsx` | Focus / Short / Long tabs. They only navigate; a coloured dot (pulsing while running) marks the mode whose session is in progress |
| `components/TimerRing.tsx` | SVG progress ring + clock |
| `components/TimerControls.tsx` | Reset / Start-Pause-Resume / Skip |
| `components/DocumentTitle.tsx` | Countdown in the browser tab title; isolated so its ticks don't re-render the page |
| `*.test.ts` | `engine.test.ts`, `segments.test.ts` |

### 4.5 `src/features/tasks/`

| File | Role |
|---|---|
| [tasksStore.ts](src/features/tasks/tasksStore.ts) | Tasks + `activeTaskId` (persisted). `add`, `remove`, `toggleFinished`, `update`, `setActive`, `credit`, `clearFinished`, `importMany` (restore: keeps yours, adds new) |
| [estimate.ts](src/features/tasks/estimate.ts) | Pure: `sessionsLeft` across open tasks |
| `components/TaskPanel.tsx` | Task card: form, list, "N sessions left" |
| `components/TaskForm.tsx` | Add task with estimated sessions |
| `components/TaskItem.tsx` | One task row: finish checkbox (asks "Mark as finished anyway?" when sessions are left; ticks straight away when all are done), title (click = make active / switch), `done/estimate` (click = edit), delete |
| `components/TaskEditor.tsx` | Inline editor: title, sessions done, estimate (steppers) |
| `components/Tasks.module.css` | Styles for the above |

### 4.6 `src/features/relax/`

| File | Role |
|---|---|
| [activities.ts](src/features/relax/activities.ts) | **Data file** of break activities: steps, optional breathing pattern, evidence level + citation + link, which break type it suits. `activitiesFor(mode)` orders them |
| [breakLog.ts](src/features/relax/breakLog.ts) | **Break log** options (all relaxation activities + everyday extras: water, snack, talked to someone, tidied up, phone), `toBreakLog()` turning ticked ids + note into what's stored on the record |
| `components/RelaxPanel.tsx` | Break pages: "Recharge" activities (opening one stores its id with the current break) and a **"What did you do?"** card: tick what you did + optional note (140 chars), saved with the break when it ends or is skipped. On a preview page activities are browsable but logging is disabled |
| `components/BreathingGuide.tsx` | Animated circle that follows a breathing pattern; respects reduced motion |

### 4.7 `src/features/history/`

| File | Role |
|---|---|
| [types.ts](src/features/history/types.ts) | **Data model** for the log: `SessionRecord` (incl. `breakLog` on breaks), `TaskSegment`, `TaskTime` (also the export shape) |
| [sessionRepository.ts](src/features/history/sessionRepository.ts) | **Storage boundary** for the log (`SessionRepository` interface + IndexedDB implementation): `add`, `list`, `importMany`, `renamePlace`, `clear`. Emits change events |
| [recordSession.ts](src/features/history/recordSession.ts) | Builds a `SessionRecord` (segments, per-task time, place, optional GPS) and saves it in the background; returns the task to credit |
| [useSessions.ts](src/features/history/useSessions.ts) | **In-memory cache** of the log shared by all pages; loads once, updates from change events |
| [studySessions.ts](src/features/history/studySessions.ts) | Pure: groups the log into **study sessions** (continuous work on one task across pomodoros) |
| [exportImport.ts](src/features/history/exportImport.ts) | `buildExportFile` (everything: sessions, derived study sessions, photos as data URLs optionally, places, tasks, settings); download export; import/merge (also restores a backup) |
| `components/HistoryView.tsx` | Stats, export/import/clear, days (paginated) with study-session cards and a lazily built timer-log table |
| `components/StudySessionCard.tsx` | One study session: task, time range, minutes, pomodoros, places, photos |
| `*.test.ts` | `sessionRepository.test.ts`, `studySessions.test.ts` |

### 4.8 `src/features/photos/`

| File | Role |
|---|---|
| [types.ts](src/features/photos/types.ts) | `PhotoRecord` (blob + metadata, keyed to a study-session id) |
| [photoRepository.ts](src/features/photos/photoRepository.ts) | IndexedDB access for photos; compresses on add; emits change events |
| [usePhotos.ts](src/features/photos/usePhotos.ts) | In-memory cache grouped by study session; creates/revokes object URLs per card |
| `components/PhotoStrip.tsx` | `AddPhotoButton` (camera icon when none) and `PhotoStrip` (thumbnails, small +, lightbox) |

### 4.9 `src/features/places/`

| File | Role |
|---|---|
| [placesStore.ts](src/features/places/placesStore.ts) | Saved places (`id`, `name`, optional `lat`/`lon`) + current place (persisted). `add`, `remove`, `select`, `rename` (rejects empty/duplicate names), `setPosition`, `restorePosition` (Cancel), `importMany` |
| [renamePlace.ts](src/features/places/renamePlace.ts) | Renames a place everywhere: the store and the name copied onto its past sessions (`sessionRepository.renamePlace`) |
| `components/PlaceNameEditor.tsx` | Inline rename box (Enter saves, Escape cancels, shows "already have a place called…") |
| [placeStats.ts](src/features/places/placeStats.ts) | Pure: completed focus sessions (and time) per place and the **6 session bands** 0–5 / 5–20 / 20–50 / 50–100 / 100–200 / 200+ (`TIERS`, `tierFor`). Skipped sessions add time but don't count as sessions |
| [formatHours.ts](src/features/places/formatHours.ts) | "3.5 h" / "45 min" formatting |
| `components/PlacePicker.tsx` | Location pin dropdown on the timer page: pick / add / rename (✎) / remove places |
| `components/PlacesView.tsx` | Places page: legend, positioner banner, map, list with Rename / Set on map / Move |
| `components/PlacePositioner.tsx` | Banner while placing: address search, current location (fresh high-accuracy reading, reports ±metres and warns when it's coarse), Cancel / Done |
| `components/PlaceMap.tsx` | MapLibre map (pins are HTML markers: never set `position` on them, see `PlaceMap.module.css`, or they drift when zooming; MapLibre renders into an inner element React never re-renders, because React would wipe MapLibre's classes; clicking to place zooms to level 17 for precision): registers the bundled worker (`setWorkerUrl`), fetches and simplifies the OpenFreeMap style, draws tier-coloured pins (lifted while placing), tooltips, click-to-place, drag, fit-to-pins, resize handling |
| `*.module.css`, `placeStats.test.ts` | Styles, tests |

### 4.10 `src/features/settings/`

| File | Role |
|---|---|
| [settingsStore.ts](src/features/settings/settingsStore.ts) | `Settings` + defaults (persisted). `getSettings()` for non-React code |
| `components/SettingsDialog.tsx` | Native `<dialog>`: durations, auto-start, sound, notifications, coordinates |
| `components/NotificationSetting.tsx` | Asks permission when ticked; explains how to unblock in Edge; "Send a test" |

### 4.11 `src/features/backup/`

| File | Role |
|---|---|
| [backupStore.ts](src/features/backup/backupStore.ts) | Backup state machine: `init` (restore handle, check permission, request persistent storage), `chooseFile`, `allowAgain`, `backupNow`, debounced `schedule`, `stop`. Writes `buildExportFile()` to the chosen file |
| [useAutoBackup.ts](src/features/backup/useAutoBackup.ts) | Mounted in the layout: runs `init` and schedules a backup on any change to sessions, photos, tasks, places or settings |
| `components/BackupSettings.tsx` | Settings → Backup: choose/change/stop file, back up now, include photos, storage status |
| `components/BackupBanner.tsx` | "Backups paused, allow access" banner after a browser restart |

### 4.12 `src/lib/` (framework-free helpers)

| File | Role |
|---|---|
| [db.ts](src/lib/db.ts) | **Opens the IndexedDB database** (`pomodoro`, v3) with migrations; typed change events (`added` / `removed` / `reset`); `getMeta`/`setMeta` for the `meta` store |
| `persistentStorage.ts` | `navigator.storage.persist()` request + status |
| `fileSystemAccess.d.ts` | Types for `showSaveFilePicker` and file-handle permissions (not in TypeScript's DOM lib yet) |
| `format.ts` | `formatClock`, `formatMinutes`, `todayKey` (local date) |
| `image.ts` | Downscale photos to ≤1600 px JPEG; blob ⇄ data URL |
| `sound.ts` | End-of-timer chime via Web Audio (no audio file) |
| `notify.ts` | Notification permission + show |
| `location.ts` | Best-effort geolocation. `precise: true` (placing a pin) = fresh high-accuracy fix; default (tagging sessions) allows a 10-min cached, normal-accuracy fix. Laptops locate via Wi-Fi/IP: expect ±20–1000 m, so it can't tell spots within one room apart |
| `geocode.ts` | Address search (OpenStreetMap Nominatim) |
| `download.ts` | Save JSON as a download |
| `useColorScheme.ts` | Tracks the OS light/dark preference |

### 4.13 `src/styles/`

| File | Role |
|---|---|
| [tokens.css](src/styles/tokens.css) | **Design tokens**: fonts, radii, shadows, colours per mode, tier colours, light/dark |
| [global.css](src/styles/global.css) | Resets and shared classes: `.card`, `.btn`, `.btn-primary`, `.btn-soft`, `.btn-link`, `.input` |

## 5. Data and storage

### 5.1 Where data physically lives

Nothing is sent to a server. Everything is stored **in the browser profile** that opened the app, under the app's **origin** (protocol + host + port, e.g. `http://localhost:5173`). The desktop app is its own "browser profile": origin `app://pomodoro`, files under `%APPDATA%\personal-pomodoro` (kept on uninstall).

| Storage | What | Size / type | Survives closing the browser? |
|---|---|---|---|
| **localStorage** | 5 small JSON blobs (timer, tasks, settings, places, backup preferences) | KBs, strings | Yes |
| **IndexedDB** `pomodoro` | Session log + photos | MBs, structured + binary | Yes |
| In-memory caches | Copies of the log and photos for fast rendering | RAM | No (rebuilt from IndexedDB) |

This is **not** the HTTP cache: it is persistent site storage. It is lost when:

- the user clears "Cookies and other site data" (or Edge is set to clear it on exit);
- the app is used in InPrivate/Incognito (wiped when the window closes);
- the browser evicts it under disk pressure (possible because the app does not yet request persistent storage; see §11);
- the app is opened at a **different origin** (another port, `127.0.0.1` vs `localhost`, another browser or device), which can't see the data at all.

Protections in place:

- On startup the app calls `navigator.storage.persist()` so the browser won't evict data under disk pressure (Edge/Chrome may grant it silently or decline; Settings → Backup shows the result).
- **Automatic backup file** (Settings → Backup, Edge/Chrome): a user-chosen JSON file rewritten ~2 s after any change. Survives clearing browser data.
- **History → Export JSON** for a manual copy (any browser).

### 5.2 localStorage keys

All written through Zustand `persist` as `{ "state": {...}, "version": n }`.

| Key | Version | Contents |
|---|---|---|
| `pomodoro.timer` | 3 | `mode`, `pausedRemainingMs`, `endAt` (epoch ms or null), `startedAt`, `focusDoneToday`, `day` (YYYY-MM-DD), `breakActivityId`, `breakDone[]`, `breakNote`, `segments[]`, `openSegment` |
| `pomodoro.tasks` | 1 | `tasks[]` (`id`, `title`, `estimate`, `completed`, `finished`, `createdAt`), `activeTaskId` |
| `pomodoro.settings` | 1 | `focus`, `short`, `long` (minutes), `longBreakInterval`, `autoStartBreaks`, `autoStartFocus`, `sound`, `notifications`, `recordCoordinates`, `closeToTray` (desktop) |
| `pomodoro.places` | 1 | `places[]` (`id`, `name`, `lat?`, `lon?`), `currentPlaceId` |
| `pomodoro.backup` | 1 | `includePhotos`, `lastBackupAt` (status and file handle are re-derived on startup) |

Version bumps: `pomodoro.timer` v1 → v2 added `segments`/`openSegment`, v3 added `breakDone`/`breakNote` (migrated with defaults). Settings merge over defaults, so new fields get default values automatically.

### 5.3 IndexedDB

Database **`pomodoro`**, version **3** ([src/lib/db.ts](src/lib/db.ts)):

| Store | Key | Index | Value | Added in |
|---|---|---|---|---|
| `sessions` | `id` | `startedAt` | `SessionRecord` | v1 |
| `photos` | `id` | `studySessionId` | `PhotoRecord` (includes the image `Blob`) | v2 |
| `meta` | out-of-line key | none | Small values, e.g. `backupFileHandle` (a `FileSystemFileHandle`) | v3 |

Writes go through repositories ([sessionRepository.ts](src/features/history/sessionRepository.ts), [photoRepository.ts](src/features/photos/photoRepository.ts)), which then fire window events:

| Event | Detail | Effect on caches |
|---|---|---|
| `pomodoro:sessions-changed` | `added` (records) / `reset` | Insert in place / reload |
| `pomodoro:photos-changed` | `added` / `removed` (ids) / `reset` | Regroup / reload |

### 5.4 Why the port is pinned

Browser storage and permissions (notifications, location) are per origin. If the dev server silently moved from 5173 to 5174 because 5173 was busy, the app would look empty and permissions would reset. `strictPort: true` makes it fail loudly instead.

### 5.5 Data model

```mermaid
classDiagram
  class SessionRecord {
    id
    mode: focus|short|long
    status: completed|skipped
    startedAt / endedAt (ISO)
    plannedSeconds
    activeSeconds
    task: id,title (most time)
    segments: TaskSegment[]
    taskTime: TaskTime[]
    location: placeId,label,lat?,lon?,accuracyM?
    breakActivityId
    breakLog: done[id,title], note (breaks)
  }
  class TaskSegment {
    taskId / taskTitle
    startedAt / endedAt
    seconds / minutes
  }
  class StudySession {
    id = firstRecordId#segmentIndex
    taskId / taskTitle
    startedAt / endedAt
    focusSeconds
    timerSessionIds[]
    places[]
  }
  class PhotoRecord {
    id
    studySessionId
    name / type / addedAt
    blob
  }
  class Place {
    id / name
    lat? / lon?
  }
  class Task {
    id / title
    estimate / completed
    finished
  }
  SessionRecord "1" o-- "*" TaskSegment
  StudySession ..> SessionRecord : derived from
  PhotoRecord --> StudySession : studySessionId
  SessionRecord --> Place : location.placeId
  TaskSegment --> Task : taskId
```

Notes:

- **Timer session** = one pomodoro or break (stored). **Study session** = continuous work on one task, derived on the fly (not stored). Its id is `<first timer-session id>#<segment index>`, stable as long as records are not edited.
- Records keep **copies** of task titles and place names (denormalised), so history stays readable after a task or place is deleted.
- `segments`/`taskTime` exist only on focus records created after task switching was added; older records are handled by treating the whole session as one segment.

### 5.6 Export / backup file format (v4)

```text
{
  format: "personal-pomodoro.sessions",
  version: 4,
  exportedAt,
  sessions: SessionRecord[],                 // the log
  studySessions: [...],                      // derived, for reading only (ignored on import)
  photos: [{ id, studySessionId, name, type, addedAt, dataUrl? }],
  places: [{ id, name, lat?, lon? }],        // v3+
  tasks: { tasks: Task[], activeTaskId },    // v4+
  settings: Settings                         // v4+
}
```

Import merges: sessions and photos with the same id are overwritten; places and tasks are added if new (yours are kept as they are; a place without a position gets one from the file); settings in the file replace current ones (unknown keys and wrong types are dropped). Older versions (2, 3) import fine; missing sections are skipped.

## 6. Key flows

### 6.1 Timer lifecycle

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Running: start()
  Running --> Paused: pause()
  Paused --> Running: start()
  Running --> Idle: reset()
  Paused --> Idle: reset()
  Running --> NextMode: endAt reached → complete()
  Running --> NextMode: skip()
  Paused --> NextMode: skip()
  NextMode --> Idle: auto-start off
  NextMode --> Running: auto-start on
```

- The timer stores an **end timestamp** (`endAt`), not a counter, so it stays accurate when the tab is in the background and survives reloads (on reload, an overdue session completes immediately, ending at `endAt`).
- `useTimerTicker` (mounted once in the layout) checks every 250 ms and calls `complete()`.
- `complete()` → `recordSession()` (async save) → credit the task with the most time → chime/notification → `nextMode()` (long break every N) → optional auto-start.
- `skip()` logs a **skipped** record only if the session was started; it doesn't count toward totals. Skipping focus always goes to a short break (`modeAfterSkip`), so a skip can't trigger a second long break.
- The **URL follows the store** when the timer moves on by itself (`useModeRouteSync`): when a session ends, the app navigates to the next mode's page. Browsing to another timer page never stops a session in progress (§6.8).

### 6.2 Task switching inside a focus session

1. `start()` opens a segment for the active task.
2. Changing the active task fires the tasks-store subscription → `switchTask()` closes the open segment and opens a new one.
3. `pause()` closes the segment; resuming opens a new one (so pauses are excluded).
4. On complete/skip, segments are converted to `segments[]` (with minutes) and summed into `taskTime[]`; the task with the most time gets the session credit.

### 6.3 Study sessions

`buildStudySessions(records, maxGapMs)` flattens all focus segments in time order and joins consecutive ones with the **same task** whose gap is ≤ `long break + 10 min`. A task change, or a longer gap, starts a new study session.

### 6.4 Places map

1. `timeByPlace()` counts completed focus sessions (and sums `activeSeconds`) per `location.placeId` (or per label for deleted places) → sessions → band (`tierFor`). Bands were hours until v1.2.0; switched to sessions because hour bands took too long to change colour.
2. `PlaceMap` fetches the OpenFreeMap style JSON, hides every label except area names, recolours harsh black layers in dark mode, then draws HTML pin markers coloured `var(--tier-n)`.
3. Placing (Set on map / Move): map click or pin drag calls `setPosition`; **Cancel** calls `restorePosition` with the position saved when placing started.

### 6.5 Recording a place / coordinates

The **current place** (timer page pin) is copied onto every new record. GPS coordinates are only requested if Settings → "Also save my device location" is on.

### 6.6 Automatic backup

```mermaid
sequenceDiagram
  participant U as User
  participant App
  participant FS as Backup file
  U->>App: Settings → Choose backup file (click)
  App->>FS: showSaveFilePicker → handle (saved in IndexedDB meta)
  App->>FS: write buildExportFile()
  Note over App: any change to sessions, photos, tasks, places or settings
  App->>App: schedule() with a 2 s debounce
  App->>FS: queryPermission granted → createWritable → write → close
  Note over App: after a browser restart
  App->>App: init() finds permission "prompt" → status needs-permission
  App-->>U: banner "Backups paused, Allow"
  U->>App: Allow (click)
  App->>FS: requestPermission → write pending changes
```

### 6.7 Keyboard shortcuts vs focused controls

Browsers let Space activate whatever control has focus, and a clicked checkbox or button keeps focus. Before v1.0.1 this meant: click a task's checkbox or title, later press Space to start the timer, and the browser ticked the task as finished (or toggled the active task) instead.

How it works now (`useKeyboardShortcuts.ts`):

1. A capture-phase `pointerdown` + `focusin` pair records the element that received focus from a mouse/touch.
2. Pressing Tab clears that record (the user is navigating by keyboard).
3. On Space: if the focused control is the mouse-focused one (or nothing interactive is focused), Space is the timer shortcut and the browser's default action is cancelled on keydown and keyup. If the user reached the control with Tab, Space operates it as normal.

`:focus-visible` can't be used for this check: Chromium switches to "keyboard modality" on the Space keydown itself, so the clicked control already matches `:focus-visible` when the handler runs.

As a second safety net, ticking a task that still has sessions left shows an inline confirmation in the row.

Verified with real input events in headless Edge via CDP (`Input.dispatchMouseEvent` / `Input.dispatchKeyEvent`); synthetic `element.click()` / `dispatchEvent` can't reproduce focus behaviour.

### 6.8 Browsing timer pages without stopping the timer

| Situation | Opening another timer page… | Start on that page… |
|---|---|---|
| Nothing started (`startedAt === null`) | switches the timer to that mode (nothing to lose) | starts it |
| A session is running or paused | shows a **preview**; the session keeps going; tab dot + "Focus is running · 12:34 · Back to it" | `startMode(mode)`: logs the session in progress as **skipped**, then starts this mode |

Theme colours follow the page you're looking at; the browser tab title and tray keep showing the running session. Keyboard shortcuts only work on the running session's page, so R/S can't reset or skip it from a preview.

### 6.9 Break log

During a break, ticks and the note live in the timer store (`breakDone`, `breakNote`, persisted, so a reload keeps them). When the break completes or is skipped, `recordSession` stores `breakLog: { done: [{ id, title }], note }` on the record (titles copied so history stays readable), and the next session starts with an empty log. History's timer log shows them in the "Task / activity" column.

### 6.10 Renaming a place

`renamePlace(id, name)` updates the place in the store and rewrites `location.label` on that place's past session records, then resets the in-memory log cache. History, the map, study sessions and exports all show the new name. Names are unique (case-insensitive).

## 7. UI and design system

- **Tokens** in [tokens.css](src/styles/tokens.css): change colours/fonts there, not in components.
- **Mode colours** (calm, low saturation; chosen from colour-psychology research): focus = dusty blue, short break = sage green, long break = lavender. `<html data-mode>` switches `--accent`/`--accent-soft`.
- **Tier colours** `--tier-1…6`: one blue hue, light (few hours) → dark (many hours) in both themes. Validated as an ordinal ramp (monotone lightness, visible steps, lightest step ≥ 2:1 contrast on the card).
- **Fonts**: Fredoka (headings, clock) + Nunito (body).
- **Dark mode** follows the OS (`prefers-color-scheme`); there's no manual toggle yet.
- **Accessibility so far**: semantic buttons, `aria-*` on tabs/toggles, visible focus rings, reduced-motion respected for animations, text views next to colour (map list, legend labels).

## 8. External services and browser APIs

| Service / API | Used for | When | Data sent |
|---|---|---|---|
| OpenFreeMap (`tiles.openfreemap.org`) | Map style, tiles, fonts | Opening Places | Map area being viewed |
| OpenStreetMap Nominatim | Address search | Pressing Search while placing | The search text |
| Geolocation API | Current location / session coordinates | Button press, or per session if enabled | Handled by the browser/OS |
| Notifications API | Timer-end notification | Timer ends, if allowed | None (local) |
| Web Audio | Chime | Timer ends, if enabled | None |
| IndexedDB / localStorage | Storage | Always | None (local) |
| File System Access API | Backup file | After changes, once a file is chosen | Written to the user's chosen local file |
| Storage API (`persist`) | Ask not to evict data | App start | None |

No analytics, accounts or API keys.

## 9. Testing

`npm test` runs 27 Vitest unit tests:

| Test file | Covers |
|---|---|
| `lib/format.test.ts` | Clock and minutes formatting |
| `timer/engine.test.ts` | Long-break rule, skip rule, remaining time |
| `timer/segments.test.ts` | Segment closing, per-task totals, crediting |
| `tasks/estimate.test.ts` | Sessions left |
| `tasks/tasksStore.test.ts` | Restore merge: keeps your tasks, adds new, active-task rule |
| `history/studySessions.test.ts` | Joining across breaks, splitting on switch/gap, old records |
| `history/sessionRepository.test.ts` | IndexedDB add/list/clear, `renamePlace` relabels only that place's sessions (fake-indexeddb) |
| `relax/breakLog.test.ts` | Break log: titles, unknown ids dropped, empty → null, note length cap |
| `places/placeStats.test.ts` | Hour bands, per-place totals, deleted places |

Not covered yet: React components (including the Space-vs-focused-control behaviour, verified manually with real input in headless Edge, §6.7), most store action sequences, export/import round-trip, map behaviour, the backup writer (verified manually in the browser, with an OPFS file handle standing in for the save dialog). Manual testing used `test-data/map-demo.json` on a throwaway port (`npm run dev -- --port 5199`, or the production build with `npm run preview -- --port 5198`) so real data isn't touched.

Desktop app checks: launch with a throwaway profile and remote debugging, e.g.
`release/win-unpacked/Pomodoro.exe --remote-debugging-port=9333 --user-data-dir=<temp folder>`, then inspect the page through the Chrome DevTools Protocol (open `http://127.0.0.1:9333`, or `chrome://inspect` in Edge/Chrome). This is how routing, storage, the backup API, notifications and map rendering were verified in the packaged exe. **Always test the production build** (`npm run preview` or the exe) before a release: the empty-map bug only appeared there, not in the dev server.

## 10. Performance notes

- The session log is read from IndexedDB **once per app visit**; new sessions are inserted into the in-memory copy (no re-read). Import/Clear trigger a reload.
- History shows **14 days** first ("Show older" adds 30) and builds a day's timer-log table **only when opened**. With ~4,600 records: ~0.1–0.25 s to open (was ~3.7 s, 52k → ~700 DOM nodes).
- Photos are loaded in one query and grouped; object URLs are created per visible card.
- The countdown re-renders only small components (`DocumentTitle`, timer card); task/relax panels are passed as stable children.
- `/places` and MapLibre (~290 kB gzipped) are lazy-loaded.

## 11. Known limitations and improvement ideas

Grouped by area, roughly most impactful first.

**Data safety and storage**

- **The live copy is still in one browser profile.** The backup file (Edge/Chrome) and Export cover recovery, but there's no sync between devices. Options: cloud sync (needs a backend or a service like Supabase/Firebase), or reading the backup file on startup to offer "restore from your backup?" when local data is empty.
- The backup rewrites the **whole** file on each change (fine for years of sessions; with many photos it gets large). Writing photos as separate files via a directory handle would keep writes small.
- After each browser restart the backup needs one click to re-allow (browser security rule); Edge's "Allow on every visit" option avoids it.
- No automatic backup in Firefox/Safari (no File System Access API); a periodic "export reminder" would help there.
- The break log can only be filled in during the break; there's no way to edit it afterwards from History.
- Restoring merges rather than replaces; there's no "replace everything with this backup" option.
- Photos in the export/backup are base64 (about 33% larger). A `.zip` would be smaller.

**Timer behaviour**

- **Notifications/chime only work while the app is open** (a browser tab, or the desktop window). Browser: a service worker (PWA) could notify with the tab closed. Desktop: closing the window keeps it running in the system tray (on by default).
- **Multiple open tabs** each run a ticker and could both call `complete()`. A `BroadcastChannel` or a leader-tab lock would prevent double logging.
- `focusDoneToday` resets at local midnight, and a session spanning midnight counts toward the new day.

**Data model**

- A pomodoro is credited **entirely** to the task with the most time; fractional credit (e.g. 0.6/0.4) would be more accurate.
- The study-session gap rule (long break + 10 min) is a heuristic; it could be a setting.
- Study-session ids depend on record ids and segment order. Editing or deleting records (not possible yet) would orphan photos.
- No way to **edit or delete individual log entries** from History.
- Place names are copied onto records; renaming a place doesn't update old records (no rename feature yet either).

**UI / UX**

- No manual light/dark toggle (follows the OS).
- No undo for deleting a task or place.
- History loads the **whole** log into memory; with years of data a paged IndexedDB query (by `startedAt` index) would scale better.
- Analytics are minimal (today/total). Ideas from the original idea doc: focus trends, best times of day, place vs productivity.
- Accessibility: not yet audited with a screen reader; map pins aren't keyboard-focusable (the list is the keyboard path).

**Desktop app**

- "Use my current location" doesn't work in Electron on Windows (Chromium's location service needs a Google API key); choose places on the map or by address instead. A native Windows location bridge could fix it.
- No auto-update yet (electron-builder + GitHub Releases `publish` config + `electron-updater` would add it).
- The tray needs a Quit (tray menu) to really exit; with "Keep running in the system tray" off, closing quits and an overdue session completes on next launch.
- Tray menu Start/Pause controls the current mode only; there's no "start break" from the tray.
- Unsigned exe (SmartScreen warning); ~112 MB because Electron bundles Chromium.

**Engineering**

- No component/E2E tests (React Testing Library, Playwright).
- No linting/formatting config (ESLint/Prettier) or CI.
- The demo JSON (~0.5 MB) is committed; it could be generated on demand instead.
- Nominatim has a 1 request/second policy; a debounce and a custom User-Agent via a proxy would be needed for wider use.

## 12. How to extend

| Want to… | Do this |
|---|---|
| Add a page | Create `src/pages/XPage.tsx`, add a route in `src/app/App.tsx` (use `lazy` for heavy pages), add a nav link in `AppLayout`'s `navLinks` |
| Add a timer mode | Add to `MODES` in `features/timer/modes.ts`, add a duration to `Settings` + defaults, create its page and route |
| Add a break activity | Append to `RELAX_ACTIVITIES` in `features/relax/activities.ts` (add `breathing` phases for the animated guide) |
| Change the session bands | Edit `TIERS` in `features/places/placeStats.ts`; colours in `--tier-*` (`styles/tokens.css`) |
| Store the log elsewhere | Implement `SessionRepository` (and the photo repository) and swap the exported instances; keep firing change events so caches update |
| Change an IndexedDB store | Bump `DB_VERSION` in `lib/db.ts` and add an `if (oldVersion < n)` migration step |
| Change a persisted store's shape | Bump its `persist` `version` and add a `migrate` function |
| Read the log in a new feature | `const { sessions } = useSessions()` (cached; no extra reads) |
| Include new data in backups | Add it to `buildExportFile`/`importSessions` in `exportImport.ts`, bump `FORMAT_VERSION`, and subscribe its store in `useAutoBackup` |

## 13. Releasing a new version

1. Bump `"version"` in `package.json` (e.g. `1.0.0` → `1.1.0`); the exe names and installer use it.
2. `npm test` and `npm run build` must pass.
3. Check the production build: `npm run preview -- --port 5198` (Places map draws, no console errors).
4. `npm run dist:win` → `release/Pomodoro-Setup-<version>.exe` and `release/Pomodoro-Portable-<version>.exe`.
5. Smoke-test `release/win-unpacked/Pomodoro.exe` (timer, History, Places map, Settings → Backup).
6. Commit, push, then publish:
   `gh release create v<version> release/Pomodoro-Setup-<version>.exe release/Pomodoro-Portable-<version>.exe --title "Pomodoro <version>" --notes "<what changed>"`
7. Update this guide and the README for anything that changed.

Released so far: **v1.0.0** (first desktop release), **v1.1.0** (system tray, break log, place renaming, browse timer pages without stopping, Space-shortcut fix), **v1.1.1** (map pin drift fix, precise place positioning, no finish-time estimate), **v1.2.0** (map bands by focus sessions instead of hours).
