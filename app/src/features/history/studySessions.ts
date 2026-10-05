// Groups the timer log into "study sessions": continuous work on one task, which can span
// several pomodoros (with breaks in between) or be part of one (if the task was switched mid-way).
import type { SessionRecord, TaskSegment } from "./types";

export interface StudySession {
  /** Stable id: first timer-session id + segment index. Photos are attached by this id. */
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  startedAt: string;
  endedAt: string;
  focusSeconds: number;
  /** Timer sessions (pomodoros) this study session touches. */
  timerSessionIds: string[];
  places: string[];
  segments: TaskSegment[];
}

/** Default allowed gap between two stretches of work for them to count as continuous. */
export const DEFAULT_MAX_GAP_MS = 40 * 60 * 1000;

/** Older records (before task switching was tracked) have no segments: treat them as one. */
function segmentsOf(r: SessionRecord): TaskSegment[] {
  if (r.segments?.length) return r.segments;
  return [
    {
      taskId: r.task?.id ?? null,
      taskTitle: r.task?.title ?? null,
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      seconds: r.activeSeconds,
      minutes: Math.round((r.activeSeconds / 60) * 10) / 10,
    },
  ];
}

/**
 * @param records timer log in any order (breaks are ignored)
 * @param maxGapMs longest gap (e.g. a long break) that still counts as continuous
 * @returns study sessions, newest first
 */
export function buildStudySessions(records: SessionRecord[], maxGapMs = DEFAULT_MAX_GAP_MS): StudySession[] {
  const items = records
    .filter((r) => r.mode === "focus")
    .flatMap((r) => segmentsOf(r).map((seg, i) => ({ record: r, seg, key: `${r.id}#${i}` })))
    .filter(({ seg }) => seg.seconds > 0)
    .sort((a, b) => a.seg.startedAt.localeCompare(b.seg.startedAt));

  const sessions: StudySession[] = [];
  let current: StudySession | null = null;

  for (const { record, seg, key } of items) {
    const gap = current ? Date.parse(seg.startedAt) - Date.parse(current.endedAt) : Infinity;
    if (current && current.taskId === seg.taskId && gap <= maxGapMs) {
      current.endedAt = seg.endedAt;
      current.focusSeconds += seg.seconds;
      current.segments.push(seg);
      if (!current.timerSessionIds.includes(record.id)) current.timerSessionIds.push(record.id);
    } else {
      current = {
        id: key,
        taskId: seg.taskId,
        taskTitle: seg.taskTitle,
        startedAt: seg.startedAt,
        endedAt: seg.endedAt,
        focusSeconds: seg.seconds,
        timerSessionIds: [record.id],
        places: [],
        segments: [seg],
      };
      sessions.push(current);
    }
    const place = record.location?.label;
    if (place && !current.places.includes(place)) current.places.push(place);
  }

  return sessions.reverse();
}
