import { downloadJson } from "@/lib/download";
import { todayKey } from "@/lib/format";
import { blobToDataUrl, dataUrlToBlob } from "@/lib/image";
import { photoRepository } from "@/features/photos/photoRepository";
import type { PhotoRecord } from "@/features/photos/types";
import { usePlacesStore, type Place } from "@/features/places/placesStore";
import { DEFAULT_SETTINGS, getSettings, useSettingsStore, type Settings } from "@/features/settings/settingsStore";
import { useTasksStore, type Task } from "@/features/tasks/tasksStore";
import { sessionRepository } from "./sessionRepository";
import { buildStudySessions, type StudySession } from "./studySessions";
import type { SessionRecord } from "./types";

const FORMAT = "personal-pomodoro.sessions";
/** v3 added places; v4 added tasks and settings (a full backup). Older files still import. */
const FORMAT_VERSION = 4;

type ExportedPhoto = Omit<PhotoRecord, "blob"> & { dataUrl?: string };

export interface ExportFile {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  /** Every timer session (pomodoro or break), with per-task segments and minutes. */
  sessions: SessionRecord[];
  /** Derived for convenience: continuous work on one task. Ignored on import (rebuilt from `sessions`). */
  studySessions: (Omit<StudySession, "segments"> & { minutes: number; photoIds: string[] })[];
  /** Photo metadata; `dataUrl` holds the image when exported with photos. */
  photos: ExportedPhoto[];
  /** Saved places with map positions (v3+). */
  places?: Place[];
  /** Task list and active task (v4+). */
  tasks?: { tasks: Task[]; activeTaskId: string | null };
  /** App settings (v4+). */
  settings?: Settings;
}

/** Everything the app stores, as one JSON-serialisable object. Used by Export and by the backup file. */
export async function buildExportFile(includePhotoData: boolean): Promise<ExportFile> {
  const [sessions, photos] = await Promise.all([sessionRepository.list(), photoRepository.listAll()]);
  const maxGap = (getSettings().long + 10) * 60_000;
  const { tasks, activeTaskId } = useTasksStore.getState();

  return {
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
    tasks: { tasks, activeTaskId },
    settings: getSettings(),
  };
}

export async function exportSessions(includePhotoData: boolean): Promise<void> {
  downloadJson(`pomodoro-sessions-${todayKey()}.json`, await buildExportFile(includePhotoData));
}

export interface ImportResult {
  sessions: number;
  photos: number;
  places: number;
  tasks: number;
  settings: boolean;
}

/** Keep only known setting keys with the right value types, so a hand-edited file can't break the app. */
function sanitiseSettings(input: unknown): Partial<Settings> | null {
  if (!input || typeof input !== "object") return null;
  const out: Partial<Settings> = {};
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === typeof DEFAULT_SETTINGS[key]) (out as Record<string, unknown>)[key] = value;
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Restore from an export or backup file. Sessions and photos with the same id are overwritten;
 * tasks and places are added if new (yours are kept); settings in the file replace current ones.
 */
export async function importSessions(file: File): Promise<ImportResult> {
  const parsed = JSON.parse(await file.text()) as Partial<ExportFile>;
  if (parsed.format !== FORMAT || !Array.isArray(parsed.sessions)) {
    throw new Error("This file isn't a Pomodoro export or backup.");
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
  const tasks = (parsed.tasks?.tasks ?? []).filter(
    (t): t is Task => typeof t?.id === "string" && typeof t?.title === "string",
  );
  const settings = sanitiseSettings(parsed.settings);
  if (settings) useSettingsStore.getState().update(settings);

  return {
    sessions: await sessionRepository.importMany(sessions),
    photos: photos.length ? await photoRepository.importMany(photos) : 0,
    places: usePlacesStore.getState().importMany(places),
    tasks: useTasksStore.getState().importMany(tasks, parsed.tasks?.activeTaskId ?? null),
    settings: settings !== null,
  };
}
