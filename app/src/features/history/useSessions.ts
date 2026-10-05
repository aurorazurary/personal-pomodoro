import { useEffect } from "react";
import { create } from "zustand";
import { onSessionsChanged, sessionRepository } from "./sessionRepository";
import type { SessionRecord } from "./types";

interface SessionsCache {
  /** Newest first. */
  sessions: SessionRecord[];
  status: "idle" | "loading" | "ready";
  load: () => Promise<void>;
}

/**
 * In-memory copy of the session log, shared by every page. It is read from IndexedDB once,
 * then kept current from change events: a new session is inserted in place; only an import
 * or clear triggers a full re-read. Opening History or Places again costs nothing.
 */
const useSessionsCache = create<SessionsCache>()((set, get) => ({
  sessions: [],
  status: "idle",
  load: async () => {
    if (get().status === "loading") return;
    set({ status: "loading" });
    const sessions = await sessionRepository.list();
    set({ sessions, status: "ready" });
  },
}));

onSessionsChanged((change) => {
  const cache = useSessionsCache.getState();
  if (cache.status === "idle") return; // nothing cached yet; the first reader will load fresh data
  if (change.type === "added") {
    const ids = new Set(change.items.map((r) => r.id));
    const merged = [...change.items, ...cache.sessions.filter((r) => !ids.has(r.id))];
    merged.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    useSessionsCache.setState({ sessions: merged });
  } else if (change.type === "removed") {
    const ids = new Set(change.ids);
    useSessionsCache.setState({ sessions: cache.sessions.filter((r) => !ids.has(r.id)) });
  } else {
    void cache.load();
  }
});

/** All logged sessions, newest first. Loads once per app session, then stays in sync. */
export function useSessions(): { sessions: SessionRecord[]; loading: boolean } {
  const sessions = useSessionsCache((s) => s.sessions);
  const status = useSessionsCache((s) => s.status);
  useEffect(() => {
    if (useSessionsCache.getState().status === "idle") void useSessionsCache.getState().load();
  }, []);
  return { sessions, loading: status !== "ready" && sessions.length === 0 };
}
