import { downloadJson } from "@/lib/download";
import { todayKey } from "@/lib/format";
import { blobToDataUrl, dataUrlToBlob } from "@/lib/image";
import { photoRepository } from "@/features/photos/photoRepository";
import type { PhotoRecord } from "@/features/photos/types";
import { usePlacesStore, type Place } from "@/features/places/placesStore";
import { getSettings } from "@/features/settings/settingsStore";
import { sessionRepository } from "./sessionRepository";
import { buildStudySessions, type StudySession } from "./studySessions";
import type { SessionRecord } from "./types";

const FORMAT = "personal-pomodoro.sessions";
const FORMAT_VERSION = 3;

type ExportedPhoto = Omit<PhotoRecord, "blob"> & { dataUrl?: string };

interface ExportFile {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  /** Every timer session (pomodoro or break), with per-task segments and minutes. */
  sessions: SessionRecord[];
  /** Derived for convenience: continuous work on one task. Rebuilt from `sessions` on import. */
  studySessions: (Omit<StudySession, "segments"> & { minutes: number; photoIds: string[] })[];
  /** Photo metadata; `dataUrl` holds the image when exported with photos. */
  photos: ExportedPhoto[];
  /** Saved places with map positions (added in version 3). */
  places?: Place[];
}

export async function exportSessions(includePhotoData: boolean): Promise<void> {
  const [sessions, photos] = await Promise.all([sessionRepository.list(), photoRepository.listAll()]);
  const maxGap = (getSettings().long + 10) * 60_000;

  const file: ExportFile = {
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    sessions,
    studySessions: buildStudySessions(sessions, maxGap).map(({ segments: _segments, ...s }) => ({
      ...s,
      minutes: Math.round((s.focusSeconds / 60) * 10) / 10,
      photoIds: photos.filter((p) => p.studySessionId === s.id).map((p) => p.id),
    })),
    photos: await Promise.all(
      photos.map(async ({ blob, ...meta }) => (includePhotoData ? { ...meta, dataUrl: await blobToDataUrl(blob) } : meta)),
    ),
    places: usePlacesStore.getState().places,
  };
  downloadJson(`pomodoro-sessions-${todayKey()}.json`, file);
}

export interface ImportResult {
  sessions: number;
  photos: number;
  places: number;
}

/** Merge sessions, photos and places from an export. Same session/photo ids are overwritten; see placesStore.importMany for places. */
export async function importSessions(file: File): Promise<ImportResult> {
  const parsed = JSON.parse(await file.text()) as Partial<ExportFile>;
  if (parsed.format !== FORMAT || !Array.isArray(parsed.sessions)) {
    throw new Error("This file isn't a Pomodoro session export.");
  }
  const sessions = parsed.sessions.filter(
    (s): s is SessionRecord => typeof s?.id === "string" && typeof s?.startedAt === "string",
  );
  const photos: PhotoRecord[] = [];
  for (const p of parsed.photos ?? []) {
    if (typeof p?.id !== "string" || typeof p.dataUrl !== "string") continue;
    const { dataUrl, ...meta } = p;
    photos.push({ ...meta, blob: await dataUrlToBlob(dataUrl) });
  }
  const places = (parsed.places ?? []).filter((p): p is Place => typeof p?.id === "string" && typeof p?.name === "string");
  return {
    sessions: await sessionRepository.importMany(sessions),
    photos: photos.length ? await photoRepository.importMany(photos) : 0,
    places: usePlacesStore.getState().importMany(places),
  };
}
