import type { SessionRecord } from "@/features/history/types";
import type { Place } from "./placesStore";

/** Hour bands for shading places. Edit here to change the bands; colours are --tier-1…6 in styles/tokens.css. */
export const TIERS = [
  { minHours: 0, label: "0–10 h" },
  { minHours: 10, label: "10–50 h" },
  { minHours: 50, label: "50–100 h" },
  { minHours: 100, label: "100–250 h" },
  { minHours: 250, label: "250–500 h" },
  { minHours: 500, label: "500+ h" },
] as const;

/** 0-based tier index for a number of hours. */
export function tierFor(hours: number): number {
  let tier = 0;
  TIERS.forEach((t, i) => {
    if (hours >= t.minHours) tier = i;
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
  focusSeconds: number;
  hours: number;
  sessions: number;
  tier: number;
}

/**
 * Focus time per place, most first. Saved places with no time yet are included.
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
    entry.sessions += 1;
    byKey.set(key, entry);
  }

  return [...byKey.entries()]
    .map(([key, e]) => {
      const hours = e.focusSeconds / 3600;
      return { key, ...e, hours, tier: tierFor(hours) };
    })
    .sort((a, b) => b.focusSeconds - a.focusSeconds || a.name.localeCompare(b.name));
}
