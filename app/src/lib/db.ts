import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { SessionRecord } from "@/features/history/types";
import type { PhotoRecord } from "@/features/photos/types";

/** Single IndexedDB database for the app. Bump DB_VERSION and add a migration step to change stores. */
export interface PomodoroDB extends DBSchema {
  sessions: {
    key: string;
    value: SessionRecord;
    indexes: { startedAt: string };
  };
  photos: {
    key: string;
    value: PhotoRecord;
    indexes: { studySessionId: string };
  };
  /** Small app-level key/value data, e.g. the backup file handle. */
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = "pomodoro";
const DB_VERSION = 3;

let dbPromise: Promise<IDBPDatabase<PomodoroDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<PomodoroDB>> {
  return (dbPromise ??= openDB<PomodoroDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore("sessions", { keyPath: "id" }).createIndex("startedAt", "startedAt");
      }
      if (oldVersion < 2) {
        db.createObjectStore("photos", { keyPath: "id" }).createIndex("studySessionId", "studySessionId");
      }
      if (oldVersion < 3) {
        db.createObjectStore("meta");
      }
    },
  }));
}

/**
 * What changed, so in-memory caches can update without re-reading everything:
 * "added"/"removed" carry the affected items; "reset" (import, clear) means reload.
 */
export type ChangeDetail<T> = { type: "added"; items: T[] } | { type: "removed"; ids: string[] } | { type: "reset" };

export function emitChange<T>(name: string, detail: ChangeDetail<T>): void {
  globalThis.dispatchEvent?.(new CustomEvent(name, { detail }));
}

export function onChange<T>(name: string, listener: (detail: ChangeDetail<T>) => void): () => void {
  const handler = (e: Event) => listener((e as CustomEvent<ChangeDetail<T>>).detail);
  globalThis.addEventListener(name, handler);
  return () => globalThis.removeEventListener(name, handler);
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await (await getDb()).get("meta", key)) as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await (await getDb()).put("meta", value, key);
}

export async function deleteMeta(key: string): Promise<void> {
  await (await getDb()).delete("meta", key);
}
