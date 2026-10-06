import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Place {
  id: string;
  name: string;
  /** Map position; unset until placed on the Places page. */
  lat?: number;
  lon?: number;
}

interface PlacesStore {
  places: Place[];
  /** Place attached to new sessions; null = not recorded. */
  currentPlaceId: string | null;
  add: (name: string) => void;
  remove: (id: string) => void;
  select: (id: string | null) => void;
  /** Rename a place. Returns an error message (e.g. name taken) or null on success. */
  rename: (id: string, name: string) => string | null;
  setPosition: (id: string, lat: number, lon: number) => void;
  /** Put a place back to an earlier position, or off the map if it had none (used by Cancel). */
  restorePosition: (id: string, previous: { lat?: number; lon?: number }) => void;
  /**
   * Merge places from an import. New ids are added; for ids you already have, your name is kept
   * and a position is only filled in if yours has none. Returns how many were added.
   */
  importMany: (incoming: Place[]) => number;
}

export const usePlacesStore = create<PlacesStore>()(
  persist(
    (set, get) => ({
      places: [],
      currentPlaceId: null,
      add: (name) =>
        set((s) => {
          const existing = s.places.find((p) => p.name.toLowerCase() === name.toLowerCase());
          if (existing) return { currentPlaceId: existing.id };
          const place = { id: crypto.randomUUID(), name };
          return { places: [...s.places, place], currentPlaceId: place.id };
        }),
      remove: (id) =>
        set((s) => ({
          places: s.places.filter((p) => p.id !== id),
          currentPlaceId: s.currentPlaceId === id ? null : s.currentPlaceId,
        })),
      select: (id) => set({ currentPlaceId: id }),
      rename: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return "Name can't be empty.";
        const clash = get().places.find((p) => p.id !== id && p.name.toLowerCase() === trimmed.toLowerCase());
        if (clash) return `You already have a place called "${clash.name}".`;
        set((s) => ({ places: s.places.map((p) => (p.id === id ? { ...p, name: trimmed } : p)) }));
        return null;
      },
      setPosition: (id, lat, lon) =>
        set((s) => ({
          places: s.places.map((p) =>
            p.id === id ? { ...p, lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) } : p,
          ),
        })),
      restorePosition: (id, previous) =>
        set((s) => ({
          places: s.places.map((p) => {
            if (p.id !== id) return p;
            const { lat: _lat, lon: _lon, ...rest } = p;
            return previous.lat !== undefined && previous.lon !== undefined
              ? { ...rest, lat: previous.lat, lon: previous.lon }
              : rest;
          }),
        })),
      importMany: (incoming) => {
        const { places } = get();
        const byId = new Map(places.map((p) => [p.id, p]));
        let added = 0;
        for (const p of incoming) {
          const mine = byId.get(p.id);
          const hasPos = typeof p.lat === "number" && typeof p.lon === "number";
          if (!mine) {
            byId.set(p.id, { id: p.id, name: p.name, ...(hasPos && { lat: p.lat, lon: p.lon }) });
            added++;
          } else if (mine.lat === undefined && hasPos) {
            byId.set(p.id, { ...mine, lat: p.lat, lon: p.lon });
          }
        }
        set({ places: [...byId.values()] });
        return added;
      },
    }),
    { name: "pomodoro.places", version: 1 },
  ),
);

export const selectCurrentPlace = (s: PlacesStore) => s.places.find((p) => p.id === s.currentPlaceId) ?? null;
