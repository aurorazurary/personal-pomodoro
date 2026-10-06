import { RELAX_ACTIVITIES } from "./activities";

/** Everyday break activities that aren't relaxation techniques but are worth logging. */
export const BREAK_EXTRAS = [
  { id: "water", title: "Drank water" },
  { id: "snack", title: "Had a snack" },
  { id: "chat", title: "Talked to someone" },
  { id: "tidy", title: "Tidied up" },
  { id: "phone", title: "Checked my phone" },
] as const;

export interface BreakLogItem {
  id: string;
  title: string;
}

/** Everything that can be ticked as "done" during a break: relaxation activities first, then extras. */
export const BREAK_LOG_OPTIONS: BreakLogItem[] = [
  ...RELAX_ACTIVITIES.map(({ id, title }) => ({ id, title })),
  ...BREAK_EXTRAS,
];

export const BREAK_NOTE_MAX = 140;

/**
 * Turn the ids ticked during a break (+ note) into what's stored on the session record.
 * Titles are copied so history stays readable if options are renamed later. Returns null when empty.
 */
export function toBreakLog(doneIds: string[], note: string): { done: BreakLogItem[]; note: string | null } | null {
  const done = doneIds
    .map((id) => BREAK_LOG_OPTIONS.find((o) => o.id === id))
    .filter((o): o is BreakLogItem => o !== undefined);
  const trimmed = note.trim().slice(0, BREAK_NOTE_MAX);
  if (done.length === 0 && !trimmed) return null;
  return { done, note: trimmed || null };
}
