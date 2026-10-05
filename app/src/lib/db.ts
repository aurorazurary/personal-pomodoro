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
}

const DB_NAME = "pomodoro";
const DB_VERSION = 2;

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
