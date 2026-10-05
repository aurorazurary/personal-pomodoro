// Pure helpers for tracking which task was worked on during a focus session.
import type { TaskSegment, TaskTime } from "@/features/history/types";

/** Segment as kept in the timer store (epoch ms). */
export interface RawSegment {
  taskId: string | null;
  taskTitle: string | null;
  startedAt: number;
  endedAt: number;
}

export interface OpenSegment {
  taskId: string | null;
  taskTitle: string | null;
  startedAt: number;
}

const toMinutes = (seconds: number) => Math.round((seconds / 60) * 10) / 10;

/** Close an open segment at `at`. Zero-length segments are dropped. */
export function closeSegment(segments: RawSegment[], open: OpenSegment | null, at: number): RawSegment[] {
  if (!open || at <= open.startedAt) return segments;
  return [...segments, { ...open, endedAt: at }];
}

export function toTaskSegments(raw: RawSegment[]): TaskSegment[] {
  return raw.map((s) => {
    const seconds = Math.round((s.endedAt - s.startedAt) / 1000);
    return {
      taskId: s.taskId,
      taskTitle: s.taskTitle,
      startedAt: new Date(s.startedAt).toISOString(),
      endedAt: new Date(s.endedAt).toISOString(),
      seconds,
      minutes: toMinutes(seconds),
    };
  });
}

/** Sum time per task, most time first. */
export function summariseTaskTime(segments: TaskSegment[]): TaskTime[] {
  const byTask = new Map<string, TaskTime>();
  for (const s of segments) {
    const key = s.taskId ?? "";
    const entry = byTask.get(key) ?? { taskId: s.taskId, taskTitle: s.taskTitle, seconds: 0, minutes: 0 };
    entry.seconds += s.seconds;
    entry.minutes = toMinutes(entry.seconds);
    byTask.set(key, entry);
  }
  return [...byTask.values()].sort((a, b) => b.seconds - a.seconds);
}

/** Task that gets credit for the session: the one with the most time (ignoring "no task"). */
export function primaryTask(taskTime: TaskTime[]): { id: string; title: string } | null {
  const top = taskTime.find((t) => t.taskId !== null);
  return top ? { id: top.taskId!, title: top.taskTitle ?? "" } : null;
}
