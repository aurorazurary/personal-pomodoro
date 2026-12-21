# Personalised Pomodoro

A calm Pomodoro timer with a task list, a study log with photos, a map of the places you study, and research-backed activities for breaks.

**Download (Windows):** [latest release](https://github.com/aurorazurary/personal-pomodoro/releases/latest), v1.2.0. Installer or portable exe. It isn't code-signed, so SmartScreen may warn: More info → Run anyway.

## What it does
- **Timer:** focus, short break and long break, each on its own page. Browsing other pages doesn't stop it.
- **Tasks:** estimate how many sessions each task needs and track how many are done. Switch task mid-session and the time is split between them.
- **Breaks:** guided relaxation activities (cyclic sighing, slow breathing, body scan, stretching, 20-20-20 eye rest) and a log of which ones you did.
- **History:** study sessions grouped from back-to-back pomodoros, with photos of your notes or desk.
- **Places:** save where you study; a map shades each place by how many focus sessions you've done there.
- **Desktop app:** keeps running in the system tray, with progress on the taskbar button.
- **Backup:** automatic backup file (Edge/Chrome), plus full export and import.

Everything stays on your device: no account, no server.

## Run it from source
See [`app/README.md`](app/README.md) to run, build and extend it, and [`app/DeveloperGuide.md`](app/DeveloperGuide.md) for the architecture.

---

## Original idea (2026-10-05)
A personalised Pomodoro timer web app.

**Core features:** work timer, break timer, task list with an estimated number of sessions per task.

**Possible later features:** analysis of focus over a session; screen monitoring to evaluate productivity. These need more research first, especially what psychology professionals say about measuring focus and productivity.

### Existing on GitHub (checked 2026-10-31)
- **[altamsh04/pomotasker](https://github.com/altamsh04/pomotasker)**: MIT, plain HTML/CSS/JS, tasks with estimated pomodoros.
- **[fprl/pomodoro-app](https://github.com/fprl/pomodoro-app)**: tasks with pomodoro estimates.
- **[usmansbk/pomofocus](https://github.com/usmansbk/pomofocus)**: a Pomofocus clone.
- **Gap:** the core features are already well covered; the focus analysis / productivity monitoring part is what's new.
