import { useEffect, useState } from "react";
import { create } from "zustand";
import { onPhotosChanged, photoRepository } from "./photoRepository";
import type { PhotoRecord } from "./types";

export interface PhotoView {
  id: string;
  name: string;
  url: string;
}

interface PhotosCache {
  byStudySession: Map<string, PhotoRecord[]>;
  status: "idle" | "loading" | "ready";
  load: () => Promise<void>;
}

const EMPTY: PhotoRecord[] = [];
const NO_VIEWS: PhotoView[] = [];

function group(records: PhotoRecord[]): Map<string, PhotoRecord[]> {
  const map = new Map<string, PhotoRecord[]>();
  for (const r of [...records].sort((a, b) => a.addedAt.localeCompare(b.addedAt))) {
    map.set(r.studySessionId, [...(map.get(r.studySessionId) ?? []), r]);
  }
  return map;
}

/** All photo records, read once and grouped by study session; kept in sync from change events. */
const usePhotosCache = create<PhotosCache>()((set, get) => ({
  byStudySession: new Map(),
  status: "idle",
  load: async () => {
    if (get().status === "loading") return;
    set({ status: "loading" });
    set({ byStudySession: group(await photoRepository.listAll()), status: "ready" });
  },
}));

onPhotosChanged((change) => {
  const cache = usePhotosCache.getState();
  if (cache.status === "idle") return;
  const all = [...cache.byStudySession.values()].flat();
  if (change.type === "added") usePhotosCache.setState({ byStudySession: group([...all, ...change.items]) });
  else if (change.type === "removed") {
    const ids = new Set(change.ids);
    usePhotosCache.setState({ byStudySession: group(all.filter((p) => !ids.has(p.id))) });
  } else void cache.load();
});

/** Photos for one study session, as object URLs (revoked when they change or the card unmounts). */
export function usePhotos(studySessionId: string): PhotoView[] {
  const records = usePhotosCache((s) => s.byStudySession.get(studySessionId) ?? EMPTY);

  useEffect(() => {
    if (usePhotosCache.getState().status === "idle") void usePhotosCache.getState().load();
  }, []);

  const [views, setViews] = useState<PhotoView[]>(NO_VIEWS);
  useEffect(() => {
    if (records.length === 0) return setViews(NO_VIEWS);
    const created = records.map((r) => ({ id: r.id, name: r.name, url: URL.createObjectURL(r.blob) }));
    setViews(created);
    return () => created.forEach((v) => URL.revokeObjectURL(v.url));
  }, [records]);

  return views;
}
