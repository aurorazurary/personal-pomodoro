import { useState } from "react";
import { useTimerStore } from "@/features/timer/timerStore";
import { activitiesFor, findActivity } from "../activities";
import { BREAK_LOG_OPTIONS, BREAK_NOTE_MAX } from "../breakLog";
import { BreathingGuide } from "./BreathingGuide";
import styles from "./RelaxPanel.module.css";

/**
 * Break page content: evidence-based activities to try, and a log of what you actually did.
 * Both are saved with the break in the session log. While another mode's session is in progress
 * this page is a preview: activities can be browsed, but logging needs this break to be the
 * current one.
 */
export function RelaxPanel({ mode }: { mode: "short" | "long" }) {
  const isCurrent = useTimerStore((s) => s.mode === mode);
  const storedId = useTimerStore((s) => s.breakActivityId);
  const setStoredId = useTimerStore((s) => s.setBreakActivity);
  const [previewId, setPreviewId] = useState<string | null>(null);
  // The open guide is part of the break's record only when this break is the current one.
  const selectedId = isCurrent ? storedId : previewId;
  const select = isCurrent ? setStoredId : setPreviewId;

  const activities = activitiesFor(mode);
  const selected = findActivity(selectedId);

  return (
    <>
      <section className="card">
        <h2 className={styles.heading}>Recharge</h2>
        <p className={styles.sub}>Pick something to do this break. Stepping away from the screen helps most.</p>

        <div className={styles.grid}>
          {activities.map((a) => (
            <button
              key={a.id}
              className={`${styles.option} ${a.id === selectedId ? styles.selected : ""}`}
              aria-pressed={a.id === selectedId}
              onClick={() => select(a.id === selectedId ? null : a.id)}
            >
              <span className={styles.optionTitle}>{a.title}</span>
              <span className={styles.optionMeta}>{a.minutes}</span>
            </button>
          ))}
        </div>

        {selected && (
          <article className={styles.detail}>
            <p className={styles.blurb}>{selected.blurb}</p>
            {selected.breathing && <BreathingGuide pattern={selected.breathing} />}
            <ol className={styles.steps}>
              {selected.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <aside className={styles.evidence}>
              <span className={styles.badge}>{selected.evidence.level}</span>
              <p>{selected.evidence.summary}</p>
              <a href={selected.evidence.url} target="_blank" rel="noreferrer">
                {selected.evidence.citation}
              </a>
            </aside>
          </article>
        )}
      </section>

      <BreakLogCard enabled={isCurrent} />
    </>
  );
}

/** "What did you do this break?" — ticks + a short note, saved with the break. */
function BreakLogCard({ enabled }: { enabled: boolean }) {
  const done = useTimerStore((s) => s.breakDone);
  const note = useTimerStore((s) => s.breakNote);
  const toggle = useTimerStore((s) => s.toggleBreakDone);
  const setNote = useTimerStore((s) => s.setBreakNote);

  return (
    <section className="card">
      <h2 className={styles.heading}>What did you do?</h2>
      {enabled ? (
        <p className={styles.sub}>Tick everything you did. It's saved with this break when it ends.</p>
      ) : (
        <p className={styles.sub}>Start this break to log what you do during it.</p>
      )}
      <div className={styles.chips} role="group" aria-label="Done during this break">
        {BREAK_LOG_OPTIONS.map((o) => {
          const on = enabled && done.includes(o.id);
          return (
            <button
              key={o.id}
              className={`${styles.chip} ${on ? styles.chipOn : ""}`}
              aria-pressed={on}
              disabled={!enabled}
              onClick={() => toggle(o.id)}
            >
              {on ? "✓ " : ""}
              {o.title}
            </button>
          );
        })}
      </div>
      <label className={styles.noteLabel}>
        <span>Note (optional)</span>
        <input
          className="input"
          value={enabled ? note : ""}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. walked to the canteen, stretched my back"
          maxLength={BREAK_NOTE_MAX}
          disabled={!enabled}
        />
      </label>
    </section>
  );
}
