import { emitChange, getDb, onChange, type ChangeDetail } from "@/lib/db";
import type { SessionRecord } from "./types";

/**
 * Storage boundary for the session log. Everything else talks to this interface,
 * so the IndexedDB backend can later be swapped for a file, a server API or a sync service.
 */
export interface SessionRepository {
  add(record: SessionRecord): Promise<void>;
  /** Newest first. */
  list(): Promise<SessionRecord[]>;
  importMany(records: SessionRecord[]): Promise<number>;
  /** Update the place name stored on every session logged at `placeId`. Returns how many changed. */
  renamePlace(placeId: string, name: string): Promise<number>;
  clear(): Promise<void>;
}

const CHANGE_EVENT = "pomodoro:sessions-changed";

export function createIndexedDbRepository(): SessionRepository {
  return {
    async add(record) {
      await (await getDb()).put("sessions", record);
      emitChange<SessionRecord>(CHANGE_EVENT, { type: "added", items: [record] });
    },
    async list() {
      const all = await (await getDb()).getAllFromIndex("sessions", "startedAt");
      return all.reverse();
    },
    async importMany(records) {
      const tx = (await getDb()).transaction("sessions", "readwrite");
      await Promise.all([...records.map((r) => tx.store.put(r)), tx.done]);
      emitChange<SessionRecord>(CHANGE_EVENT, { type: "reset" });
      return records.length;
    },
    async renamePlace(placeId, name) {
      const tx = (await getDb()).transaction("sessions", "readwrite");
      let changed = 0;
      for await (const cursor of tx.store) {
        const r = cursor.value;
        if (r.location?.placeId === placeId && r.location.label !== name) {
          await cursor.update({ ...r, location: { ...r.location, label: name } });
          changed++;
        }
      }
      await tx.done;
      if (changed) emitChange<SessionRecord>(CHANGE_EVENT, { type: "reset" });
      return changed;
    },
    async clear() {
      await (await getDb()).clear("sessions");
      emitChange<SessionRecord>(CHANGE_EVENT, { type: "reset" });
    },
  };
}

export const onSessionsChanged = (listener: (detail: ChangeDetail<SessionRecord>) => void) =>
  onChange(CHANGE_EVENT, listener);

export const sessionRepository: SessionRepository = createIndexedDbRepository();
