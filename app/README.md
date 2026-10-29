# Personal Pomodoro

> Developers: see [DeveloperGuide.md](DeveloperGuide.md) for file roles, architecture, storage and improvement ideas.

A calm Pomodoro timer with a task list, a session log, and research-backed relaxation activities for breaks.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # type-check + production build into dist/
```

## Desktop app (Windows)

Closing the window keeps Pomodoro running in the **system tray** (the icons by the clock): the timer keeps going and notifications still arrive. Click the tray icon to reopen; right-click for Start/Pause and **Quit**. The taskbar button shows the session's progress. Turn this off in Settings → "Keep running in the system tray when the window is closed".

Download from the repo's **Releases** page:

- `Pomodoro-Setup-<version>.exe`: installer (per-user, no admin; Start-menu and desktop shortcuts).
- `Pomodoro-Portable-<version>.exe`: runs without installing.

The exe isn't code-signed, so Windows SmartScreen may say "Windows protected your PC": click **More info → Run anyway**.

The desktop app keeps its own data (in `%APPDATA%\personal-pomodoro`), separate from the browser version. To move data across: Export JSON in one, Import in the other (or point both at the same backup file).

Build it yourself:

```bash
npm run desktop     # build the web app and open it in Electron
npm run dist:win    # build release/Pomodoro-Setup-<version>.exe and Pomodoro-Portable-<version>.exe
npm run icon        # regenerate build/icon.png
```

## Stack

Vite · React 19 · TypeScript (strict) · MapLibre GL + OpenFreeMap (map) · Electron + electron-builder (Windows app) · React Router (one route per timer mode) · Zustand (state, persisted to localStorage) · IndexedDB via `idb` (session log + photos) · CSS Modules · Vitest

## Structure

```
src/
  main.tsx                 entry: fonts, global styles, <App/>
  app/                     router + layout shell (header, nav, settings dialog)
  pages/                   one thin file per route; composes features
    FocusPage.tsx          /focus        timer + task list
    ShortBreakPage.tsx     /short-break  timer + relaxation activities
    LongBreakPage.tsx      /long-break   timer + relaxation activities
    HistoryPage.tsx        /history      study sessions (with photos) + timer log
    PlacesPage.tsx         /places       map of places, pins shaded by focus sessions
  features/
    timer/                 modes registry, pure engine, store, hooks, timer UI
    tasks/                 task store, estimate logic, task panel + inline task editor
    places/                saved places, location picker, time-by-place stats, map
    photos/                photo storage + upload strip for study sessions
    relax/                 break activities (data file), breathing guide, break log
    desktop/               Electron-only bridge: tray/taskbar status, close-to-tray
    history/               record types, repository, study-session grouping, export/import, history UI
    settings/              settings store + dialog
    backup/                automatic backup file (File System Access API) + settings section + banner
  lib/                     framework-free helpers (IndexedDB, format, image, sound, notifications, location, download)
  styles/                  design tokens (colours, fonts, radii) + global styles
```

Rules of thumb: pages compose features; features don't import from pages; `lib/` doesn't import from features. Pure logic (`engine.ts`, `segments.ts`, `estimate.ts`, `studySessions.ts`, `placeStats.ts`) is kept apart from React so it's easy to test.

## Extending

- **New page** (e.g. analytics): add `src/pages/AnalyticsPage.tsx`, a route in `src/app/App.tsx`, a link in `AppLayout`'s `navLinks`. Read data with `useSessions()`.
- **New timer mode**: add it to `MODES` in `features/timer/modes.ts`, give it a duration setting, a page and a route.
- **New break activity**: append to `RELAX_ACTIVITIES` in `features/relax/activities.ts`. Add `breathing` phases to get the animated guide.
- **Different storage for the log** (file, server, sync): implement `SessionRepository` in `features/history/sessionRepository.ts` and swap the exported instance.

## Backup

Data lives in the browser (localStorage + IndexedDB), which is wiped if you clear site data. To keep a safe copy:

- **Settings → Backup → Choose backup file…** (Edge/Chrome). Pick a file once, e.g. `Documents/pomodoro-backup.json`. The app rewrites it ~2 s after any change: finished sessions, tasks, places, photos (optional) and settings.
- After a browser restart, Edge asks you to re-allow access: a banner offers **Allow** (choose "Allow on every visit" in Edge's prompt to skip this next time).
- **Restore**: History → Import → pick the backup file. Sessions/photos are restored; tasks and places are added if missing; settings are replaced.
- The app also asks the browser to keep its storage permanently (`navigator.storage.persist()`); Settings shows whether it agreed.
- Firefox/Safari: no automatic file; use History → Export JSON.

## Test data

`test-data/map-demo.json` is an importable export with ~580 pomodoros over 11 weeks at seven places: one in each session band (0–5 … 200+) plus one with no map position, so the Places map shows every pin colour and the "Set on map" flow. Some pomodoros switch task half-way. Import it via History → Import. Every id starts with `demo-`, and all names end in "(demo)".

Regenerate it with `npm run demo:map` (script: `scripts/make-map-demo.mjs`).

Tip: the browser keeps data per address (port included), so to try it without mixing it into your real data, run a throwaway copy on another port, e.g. `npm run dev -- --port 5199`, and import there.

## Performance

The session log is read from IndexedDB once per visit and kept in memory (`features/history/useSessions.ts`); new sessions are added to that copy directly, and only Import/Clear trigger a re-read. Photos work the same way (`features/photos/usePhotos.ts`). History renders the latest 14 days first ("Show older" adds 30 at a time) and builds a day's timer-log table only when it's opened. With the ~4,600-record demo file, opening History takes ~0.1–0.25 s (was ~3.7 s).

## Session log

Two levels of "session":

- **Timer session**: one pomodoro or break. Stored as-is.
- **Study session**: continuous work on one task. Back-to-back pomodoros on the same task (breaks in between, gap no longer than the long break + 10 min) count as one; switching task mid-pomodoro starts a new one. Built from the log by `features/history/studySessions.ts`. Photos attach to study sessions.

Switch task mid-session by clicking another task; each stretch of work is recorded as a segment with its own minutes. The session is credited to the task with the most time.

Everything is stored in IndexedDB in the browser. History → **Export JSON** downloads (photos optional, as base64; also includes places, tasks and settings, so it doubles as a full backup):

```json
{
  "format": "personal-pomodoro.sessions",
  "version": 4,
  "exportedAt": "…",
  "sessions": [
    {
      "id": "…", "mode": "focus", "status": "completed",
      "startedAt": "2026-10-05T14:18:55Z", "endedAt": "2026-10-05T14:43:59Z",
      "plannedSeconds": 1500, "activeSeconds": 1500,
      "task": { "id": "a", "title": "Read lecture notes" },
      "segments": [
        { "taskId": "a", "taskTitle": "Read lecture notes", "startedAt": "…14:18:55Z", "endedAt": "…14:32:55Z", "seconds": 840, "minutes": 14 },
        { "taskId": "b", "taskTitle": "Tutorial 6", "startedAt": "…14:32:55Z", "endedAt": "…14:43:59Z", "seconds": 664, "minutes": 11.1 }
      ],
      "taskTime": [
        { "taskId": "a", "taskTitle": "Read lecture notes", "seconds": 840, "minutes": 14 },
        { "taskId": "b", "taskTitle": "Tutorial 6", "seconds": 664, "minutes": 11.1 }
      ],
      "location": { "placeId": "lib", "label": "COM1 library" },
      "breakActivityId": null
    }
  ],
  "studySessions": [
    { "id": "…#1", "taskTitle": "Tutorial 6", "startedAt": "…", "endedAt": "…", "focusSeconds": 664, "minutes": 11.1,
      "timerSessionIds": ["…"], "places": ["COM1 library"], "photoIds": ["…"] }
  ],
  "photos": [
    { "id": "…", "studySessionId": "…#1", "name": "notes.png", "type": "image/jpeg", "addedAt": "…", "dataUrl": "data:image/jpeg;base64,…" }
  ]
}
```

Why IndexedDB rather than writing a JSON file directly: a web page can't silently write files to disk, and IndexedDB handles a growing log and photos far better than localStorage. Photos are downscaled to 1600 px before storing.

**Places**: the pin under the timer controls holds your saved places; switch with one click. The **Places** page is a map (MapLibre with OpenFreeMap vector tiles: Positron in light mode, Dark in dark mode; free, no key; all labels except area names are hidden) where each place is a pin filled with its band colour, by completed focus sessions there (0–5 / 5–20 / 20–50 / 50–100 / 100–200 / 200+); hover a pin for details. Put a place on the map with **Set on map**: click the map, drag the pin, search an address (OpenStreetMap Nominatim, only when you press Search) or use your current location. **Move** repositions a place already on the map. While placing, the pin is drawn "picked up" (bigger, lifted, with a ground shadow); **Done** saves, **Cancel** restores the previous position (or takes a new place back off the map). The list under the map doubles as the text view. Bands live in `features/places/placeStats.ts`, colours in `--tier-1…6` (`styles/tokens.css`, validated as a single-hue ordinal ramp; light → dark = few → many hours in both themes). GPS coordinates on sessions are only attached if you turn them on in Settings.

**Photos**: a study session with no photos shows just a camera icon; once it has photos they show as thumbnails with a small + to add more.

**Tasks**: click a task's `done/estimate` count to edit its title, sessions done and estimate.

## Design notes

- **Colours**: light, low-saturation cool tones (dusty blue for focus, sage green for short breaks, lavender for long breaks). Blue/green and lighter, less saturated colours are linked with calm; saturated red with arousal. A classic tomato red was avoided on purpose.
- **Fonts**: Fredoka (rounded, playful) for headings and the clock; Nunito (rounded, highly readable) for body text. Both are self-hosted via Fontsource. To try another pairing, change `--font-display` / `--font-body` in `styles/tokens.css`.

## Break activity sources

- Cyclic sighing, mini body scan: Balban et al. (2023), *Cell Reports Medicine*. https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/
- Slow paced breathing: Zaccaro et al. (2018), *Frontiers in Human Neuroscience*. https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2018.00353/full
- Look at nature: Lee et al. (2015), *Journal of Environmental Psychology*.
- Stretch / walk: Albulescu et al. (2022), *PLOS ONE*, meta-analysis of micro-breaks. https://doi.org/10.1371/journal.pone.0272460
- 20-20-20 eye rest: American Academy of Ophthalmology guidance (eye comfort, not stress relief).
