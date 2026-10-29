import type { SessionRecord } from "@/features/history/types";
import type { Place } from "./placesStore";

/**
 * Bands for shading places, by **completed focus sessions** at that place.
 * Edit here to change the bands; colours are --tier-1…6 in styles/tokens.css.
 */
export const TIERS = [
  { minSessions: 0, label: "0–5" },
  { minSessions: 5, label: "5–20" },
  { minSessions: 20, label: "20–50" },
  { minSessions: 50, label: "50–100" },
  { minSessions: 100, label: "100–200" },
  { minSessions: 200, label: "200+" },
] as const;

/** 0-based tier index for a number of completed focus sessions. */
export function tierFor(sessions: number): number {
  let tier = 0;
  TIERS.forEach((t, i) => {
    if (sessions >= t.minSessions) tier = i;
  });
  return tier;
}

export interface PlaceTime {
  key: string;
  /** Saved place id, or null for a label from a deleted place. */
  placeId: string | null;
  name: string;
  lat?: number;
  lon?: number;
  /** Focus time actually run there (completed + skipped sessions). */
  focusSeconds: number;
  hours: number;
  /** Completed focus sessions there; this decides the band. */
  sessions: number;
  tier: number;
}

/**
 * Focus sessions and time per place, most sessions first. Saved places with none yet are included.
 * Sessions logged against a place that was later deleted are still counted under their label.
 */
export function timeByPlace(records: SessionRecord[], places: Place[]): PlaceTime[] {
  type Entry = { placeId: string | null; name: string; lat?: number; lon?: number; focusSeconds: number; sessions: number };
  const byKey = new Map<string, Entry>();
  for (const p of places) {
    byKey.set(p.id, { placeId: p.id, name: p.name, lat: p.lat, lon: p.lon, focusSeconds: 0, sessions: 0 });
  }

  for (const r of records) {
    if (r.mode !== "focus" || !r.location?.label) continue;
    const key = r.location.placeId ?? `label:${r.location.label}`;
    const entry = byKey.get(key) ?? { placeId: null, name: r.location.label, focusSeconds: 0, sessions: 0 };
    entry.focusSeconds += r.activeSeconds;
    if (r.status === "completed") entry.sessions += 1;
    byKey.set(key, entry);
  }

  return [...byKey.entries()]
    .map(([key, e]) => ({ key, ...e, hours: e.focusSeconds / 3600, tier: tierFor(e.sessions) }))
    .sort((a, b) => b.sessions - a.sessions || b.focusSeconds - a.focusSeconds || a.name.localeCompare(b.name));
}
