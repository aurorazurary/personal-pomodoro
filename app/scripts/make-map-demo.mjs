// Generates test-data/map-demo.json: an importable export (History → Import) with places
// spread across every hour band, so the Places map shows all six pin colours.
//
//   node scripts/make-map-demo.mjs
//
// Every id starts with "demo-" so the data is easy to spot. Coordinates are approximate.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PLACES = [
  // id, name, lat, lon, target focus hours (one per band, plus one unplaced)
  { id: "demo-home", name: "Home desk (demo)", lat: 1.3151, lon: 103.7652, hours: 620 }, // 500+ h
  { id: "demo-clb", name: "Central Library (demo)", lat: 1.29651, lon: 103.77304, hours: 300 }, // 250–500 h
  { id: "demo-com1", name: "COM1 study area (demo)", lat: 1.29497, lon: 103.77365, hours: 160 }, // 100–250 h
  { id: "demo-utown", name: "UTown study room (demo)", lat: 1.30443, lon: 103.77363, hours: 70 }, // 50–100 h
  { id: "demo-scilib", name: "Science Library (demo)", lat: 1.29595, lon: 103.78029, hours: 25 }, // 10–50 h
  { id: "demo-cafe", name: "Cafe at Clementi (demo)", lat: 1.31495, lon: 103.76447, hours: 4 }, // 0–10 h
  { id: "demo-hall", name: "Hall study room (demo, not on map)", hours: 12 }, // no position: tests "Set on map"
];

const TASKS = [
  { id: "demo-task-2106", title: "CS2106 revision (demo)" },
  { id: "demo-task-3263", title: "CS3263 tutorial (demo)" },
  { id: "demo-task-lab", title: "OS lab (demo)" },
  { id: "demo-task-read", title: "Readings (demo)" },
];

const FOCUS_MIN = 25;
const BREAK_MIN = 5;
const RUN_STARTS = [9 * 60, 14 * 60, 19 * 60 + 30]; // minutes after midnight; up to 3 runs a day

// Small seeded PRNG so the file is the same every time.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const iso = (ms) => new Date(ms).toISOString();
const round1 = (n) => Math.round(n * 10) / 10;

// 1. Runs of 1–4 back-to-back pomodoros, each at one place on one task.
const runs = [];
for (const place of PLACES) {
  let left = Math.round((place.hours * 60) / FOCUS_MIN);
  while (left > 0) {
    const n = Math.min(left, 1 + Math.floor(rand() * 4));
    runs.push({ place, task: pick(TASKS), n });
    left -= n;
  }
}
runs.sort(() => rand() - 0.5);

// 2. Lay runs out on past days (newest = yesterday) so nothing overlaps.
const sessions = [];
const yesterday = new Date();
yesterday.setHours(0, 0, 0, 0);
yesterday.setDate(yesterday.getDate() - 1);
let counter = 0;

runs.forEach((run, i) => {
  const day = new Date(yesterday);
  day.setDate(day.getDate() - Math.floor(i / RUN_STARTS.length));
  let t = day.getTime() + RUN_STARTS[i % RUN_STARTS.length] * 60_000;
  const location = { placeId: run.place.id, label: run.place.name };

  for (let k = 0; k < run.n; k++) {
    const start = t;
    const end = start + FOCUS_MIN * 60_000;
    // Every ~15th pomodoro switches task half-way, to exercise segments.
    const other = rand() < 0.07 ? pick(TASKS.filter((x) => x !== run.task)) : null;
    const splitAt = other ? start + Math.round(10 + rand() * 10) * 60_000 : end;
    const segments = [
      { task: run.task, from: start, to: splitAt },
      ...(other ? [{ task: other, from: splitAt, to: end }] : []),
    ].map((s) => ({
      taskId: s.task.id,
      taskTitle: s.task.title,
      startedAt: iso(s.from),
      endedAt: iso(s.to),
      seconds: (s.to - s.from) / 1000,
      minutes: round1((s.to - s.from) / 60_000),
    }));
    const taskTime = [...segments]
      .sort((a, b) => b.seconds - a.seconds)
      .map(({ taskId, taskTitle, seconds, minutes }) => ({ taskId, taskTitle, seconds, minutes }));

    sessions.push({
      id: `demo-${++counter}`,
      mode: "focus",
      status: "completed",
      startedAt: iso(start),
      endedAt: iso(end),
      plannedSeconds: FOCUS_MIN * 60,
      activeSeconds: FOCUS_MIN * 60,
      task: { id: taskTime[0].taskId, title: taskTime[0].taskTitle },
      segments,
      taskTime,
      location,
      breakActivityId: null,
    });

    if (k < run.n - 1) {
      sessions.push({
        id: `demo-${++counter}`,
        mode: "short",
        status: "completed",
        startedAt: iso(end),
        endedAt: iso(end + BREAK_MIN * 60_000),
        plannedSeconds: BREAK_MIN * 60,
        activeSeconds: BREAK_MIN * 60,
        task: null,
        location,
        breakActivityId: pick(["cyclic-sighing", "slow-breathing", "nature-view", "move", null]),
      });
    }
    t = end + BREAK_MIN * 60_000;
  }
});

const file = {
  format: "personal-pomodoro.sessions",
  version: 3,
  exportedAt: new Date().toISOString(),
  sessions: sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  studySessions: [], // derived by the app; not needed for import
  photos: [],
  places: PLACES.map(({ id, name, lat, lon }) => ({ id, name, ...(lat !== undefined && { lat, lon }) })),
};

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "test-data", "map-demo.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(file));

const focus = sessions.filter((s) => s.mode === "focus");
console.log(`Wrote ${out}`);
console.log(`${focus.length} pomodoros + ${sessions.length - focus.length} breaks over ${Math.ceil(runs.length / 3)} days`);
for (const p of PLACES) {
  const h = focus.filter((s) => s.location.placeId === p.id).length * (FOCUS_MIN / 60);
  console.log(`  ${p.name.padEnd(40)} ${h.toFixed(1).padStart(6)} h`);
}
