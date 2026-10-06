import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { formatMinutes, todayKey } from "@/lib/format";
import { findActivity } from "@/features/relax/activities";
import { photoRepository } from "@/features/photos/photoRepository";
import { useSettingsStore } from "@/features/settings/settingsStore";
import { MODES } from "@/features/timer/modes";
import { exportSessions, importSessions } from "../exportImport";
import { sessionRepository } from "../sessionRepository";
import { buildStudySessions, type StudySession } from "../studySessions";
import type { SessionRecord } from "../types";
import { useSessions } from "../useSessions";
import { StudySessionCard } from "./StudySessionCard";
import styles from "./HistoryView.module.css";

/** Days rendered at first, and how many more each "Show older" adds. Keeps the page light with a long history. */
const INITIAL_DAYS = 14;
const MORE_DAYS = 30;

const timeFmt: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const dateFmt: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" };

function focusSeconds(list: SessionRecord[]) {
  return list.filter((s) => s.mode === "focus").reduce((n, s) => n + s.activeSeconds, 0);
}

function describeLocation(loc: SessionRecord["location"]) {
  if (!loc) return "—";
  if (loc.label) return loc.label;
  return loc.lat !== undefined ? `${loc.lat}, ${loc.lon}` : "—";
}

function describeWork(s: SessionRecord) {
  if (s.taskTime && s.taskTime.length > 1) {
    return s.taskTime.map((t) => `${t.taskTitle ?? "No task"} ${Math.round(t.minutes)}m`).join(" → ");
  }
  if (s.breakLog) {
    const done = s.breakLog.done.map((d) => d.title).join(", ");
    const note = s.breakLog.note ? `“${s.breakLog.note}”` : "";
    return [done, note].filter(Boolean).join(" · ");
  }
  return s.task?.title ?? findActivity(s.breakActivityId)?.title ?? "—";
}

function groupByDay<T>(items: T[], date: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = todayKey(new Date(date(item)));
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}

export function HistoryView() {
  const { sessions, loading } = useSessions();
  const longBreakMin = useSettingsStore((s) => s.settings.long);
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [withPhotos, setWithPhotos] = useState(true);
  const [dayLimit, setDayLimit] = useState(INITIAL_DAYS);

  // Derived once per change to the log, not on every render.
  const { studyByDay, logByDay, days, totalFocus } = useMemo(() => {
    // A gap up to a long break (plus some slack) still counts as continuous study.
    const study = buildStudySessions(sessions, (longBreakMin + 10) * 60_000);
    const studyByDay = groupByDay(study, (s) => s.startedAt);
    const logByDay = groupByDay(sessions, (s) => s.startedAt);
    const days = [...new Set([...studyByDay.keys(), ...logByDay.keys()])].sort().reverse();
    return { studyByDay, logByDay, days, totalFocus: focusSeconds(sessions) };
  }, [sessions, longBreakMin]);

  const today = logByDay.get(todayKey()) ?? [];
  const focusToday = today.filter((s) => s.mode === "focus" && s.status === "completed").length;
  const shownDays = days.slice(0, dayLimit);

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const r = await importSessions(file);
      const extras = [
        r.photos && `${r.photos} photos`,
        r.places && `${r.places} new places`,
        r.tasks && `${r.tasks} new tasks`,
        r.settings && "your settings",
      ].filter(Boolean);
      setMessage(`Imported ${r.sessions} sessions${extras.length ? ` and ${extras.join(" and ")}` : ""}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Import failed.");
    }
  };

  const onClear = async () => {
    if (window.confirm("Delete the whole session log and its photos from this browser? Export it first if you want a copy.")) {
      await Promise.all([sessionRepository.clear(), photoRepository.clear()]);
      setMessage("Session log cleared.");
    }
  };

  return (
    <>
      <section className={`card ${styles.stats}`}>
        <Stat value={String(focusToday)} label="pomodoros today" />
        <Stat value={formatMinutes(focusSeconds(today))} label="focused today" />
        <Stat value={formatMinutes(totalFocus)} label="focused all time" />
      </section>

      <section className="card">
        <div className={styles.head}>
          <h2>History</h2>
          <div className={styles.actions}>
            <button className="btn btn-soft" onClick={() => void exportSessions(withPhotos)} disabled={!sessions.length}>
              Export JSON
            </button>
            <button className="btn btn-soft" onClick={() => fileInput.current?.click()}>
              Import
            </button>
            <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onImport} />
            <button className="btn-link" onClick={onClear} disabled={!sessions.length}>
              Clear
            </button>
          </div>
        </div>
        <label className={styles.exportOption}>
          <input type="checkbox" checked={withPhotos} onChange={(e) => setWithPhotos(e.target.checked)} />
          Include photos in export (larger file)
        </label>
        {message && <p className={styles.message}>{message}</p>}

        {loading ? null : sessions.length === 0 ? (
          <p className={styles.empty}>No sessions yet. Finished and skipped sessions will show up here.</p>
        ) : (
          <>
            {shownDays.map((day) => (
              <DaySection key={day} study={studyByDay.get(day) ?? []} log={logByDay.get(day) ?? []} />
            ))}
            {days.length > shownDays.length && (
              <button className={`btn btn-soft ${styles.more}`} onClick={() => setDayLimit((n) => n + MORE_DAYS)}>
                Show older ({days.length - shownDays.length} more day{days.length - shownDays.length === 1 ? "" : "s"})
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
}

function DaySection({ study, log }: { study: StudySession[]; log: SessionRecord[] }) {
  const date = new Date((study[0] ?? log[0]).startedAt);
  // The table is only built once the day's log is opened.
  const [logOpen, setLogOpen] = useState(false);
  return (
    <div className={styles.day}>
      <h3>
        {date.toLocaleDateString([], dateFmt)}
        <span>{formatMinutes(focusSeconds(log))} focused</span>
      </h3>

      {study.length > 0 && (
        <div className={styles.studyList}>
          {study.map((s) => (
            <StudySessionCard key={s.id} session={s} />
          ))}
        </div>
      )}

      <details className={styles.log} onToggle={(e) => setLogOpen(e.currentTarget.open)}>
        <summary>Timer log ({log.length})</summary>
        {logOpen && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Length</th>
                  <th>Task / activity</th>
                  <th>Where</th>
                </tr>
              </thead>
              <tbody>
                {log.map((s) => (
                  <tr key={s.id} className={s.status === "skipped" ? styles.skipped : undefined}>
                    <td>
                      {new Date(s.startedAt).toLocaleTimeString([], timeFmt)}–
                      {new Date(s.endedAt).toLocaleTimeString([], timeFmt)}
                    </td>
                    <td>
                      <span className={`${styles.pill} ${styles[s.mode]}`}>{MODES[s.mode].label}</span>
                      {s.status === "skipped" && <span className={styles.skipTag}>skipped</span>}
                    </td>
                    <td>{formatMinutes(s.activeSeconds)}</td>
                    <td>{describeWork(s)}</td>
                    <td>{describeLocation(s.location)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statValue}>{value}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}
