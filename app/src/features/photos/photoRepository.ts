import { emitChange, getDb, onChange, type ChangeDetail } from "@/lib/db";
import { compressImage } from "@/lib/image";
import type { PhotoRecord } from "./types";

const CHANGE_EVENT = "pomodoro:photos-changed";

export const photoRepository = {
  async add(studySessionId: string, file: File): Promise<void> {
    const blob = await compressImage(file);
    const record: PhotoRecord = {
      id: crypto.randomUUID(),
      studySessionId,
      name: file.name,
      type: blob.type,
      addedAt: new Date().toISOString(),
      blob,
    };
    await (await getDb()).put("photos", record);
    emitChange<PhotoRecord>(CHANGE_EVENT, { type: "added", items: [record] });
  },

  async listAll(): Promise<PhotoRecord[]> {
    return (await getDb()).getAll("photos");
  },

  async remove(id: string): Promise<void> {
    await (await getDb()).delete("photos", id);
    emitChange<PhotoRecord>(CHANGE_EVENT, { type: "removed", ids: [id] });
  },

  async importMany(records: PhotoRecord[]): Promise<number> {
    const tx = (await getDb()).transaction("photos", "readwrite");
    await Promise.all([...records.map((r) => tx.store.put(r)), tx.done]);
    emitChange<PhotoRecord>(CHANGE_EVENT, { type: "reset" });
    return records.length;
  },

  async clear(): Promise<void> {
    await (await getDb()).clear("photos");
    emitChange<PhotoRecord>(CHANGE_EVENT, { type: "reset" });
  },
};

export const onPhotosChanged = (listener: (detail: ChangeDetail<PhotoRecord>) => void) =>
  onChange(CHANGE_EVENT, listener);
