import { getCoordinates } from "@/lib/location";
import { selectCurrentPlace, usePlacesStore } from "@/features/places/placesStore";
import { getSettings } from "@/features/settings/settingsStore";
import { toBreakLog } from "@/features/relax/breakLog";
import type { ModeId } from "@/features/timer/modes";
import { primaryTask, summariseTaskTime, toTaskSegments, type RawSegment } from "@/features/timer/segments";
import { sessionRepository } from "./sessionRepository";
import type { SessionRecord } from "./types";

export interface FinishedSession {
  mode: ModeId;
  status: SessionRecord["status"];
  startedAt: number;
  endedAt: number;
  plannedMs: number;
  activeMs: number;
  segments: RawSegment[];
  breakActivityId: string | null;
  /** Breaks: ids ticked as done and the note. */
  breakDone: string[];
  breakNote: string;
}

/**
 * Build a log entry (task time + place attached) and save it in the background.
 * Returns the task to credit (most time in the session) synchronously.
 * Never throws: a logging failure must not break the timer.
 */
export function recordSession(s: FinishedSession): SessionRecord["task"] {
  const isFocus = s.mode === "focus";
  const segments = isFocus ? toTaskSegments(s.segments) : undefined;
  const taskTime = segments ? summariseTaskTime(segments) : undefined;
  const task = taskTime ? primaryTask(taskTime) : null;
  const place = selectCurrentPlace(usePlacesStore.getState());
  const wantCoords = getSettings().recordCoordinates;
  const breakLog = isFocus ? null : toBreakLog(s.breakDone, s.breakNote);

  void (async () => {
    try {
      const coords = wantCoords ? await getCoordinates() : null;
      await sessionRepository.add({
        id: crypto.randomUUID(),
        mode: s.mode,
        status: s.status,
        startedAt: new Date(s.startedAt).toISOString(),
        endedAt: new Date(s.endedAt).toISOString(),
        plannedSeconds: Math.round(s.plannedMs / 1000),
        activeSeconds: Math.round(s.activeMs / 1000),
        task,
        ...(isFocus && { segments, taskTime }),
        location: place || coords ? { placeId: place?.id ?? null, label: place?.name ?? null, ...coords } : null,
        breakActivityId: s.breakActivityId,
        ...(breakLog && { breakLog }),
      });
    } catch (err) {
      console.error("Failed to record session", err);
    }
  })();

  return task;
}
