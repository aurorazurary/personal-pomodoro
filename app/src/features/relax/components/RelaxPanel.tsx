import { useTimerStore } from "@/features/timer/timerStore";
import { activitiesFor, findActivity } from "../activities";
import { BreathingGuide } from "./BreathingGuide";
import styles from "./RelaxPanel.module.css";

/** Evidence-based break activities. The choice is saved with the break in the session log. */
export function RelaxPanel({ mode }: { mode: "short" | "long" }) {
  const selectedId = useTimerStore((s) => s.breakActivityId);
  const select = useTimerStore((s) => s.setBreakActivity);
  const activities = activitiesFor(mode);
  const selected = findActivity(selectedId);

  return (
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
  );
}
