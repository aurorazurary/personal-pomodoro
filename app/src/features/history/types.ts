import type { ModeId } from "@/features/timer/modes";

/** A continuous stretch of running time on one task inside a timer session. A pause or task switch starts a new one. */
export interface TaskSegment {
  taskId: string | null;
  taskTitle: string | null;
  startedAt: string; // ISO 8601
  endedAt: string; // ISO 8601
  seconds: number;
  minutes: number; // seconds / 60, rounded to 0.1
}

/** Total time per task within one timer session. */
export interface TaskTime {
  taskId: string | null;
  taskTitle: string | null;
  seconds: number;
  minutes: number;
}

/** One timer session (one pomodoro or break). This is also the shape of the exported JSON. */
export interface SessionRecord {
  id: string;
  mode: ModeId;
  /** "completed" = timer ran out; "skipped" = user moved on early. */
  status: "completed" | "skipped";
  startedAt: string; // ISO 8601
  endedAt: string; // ISO 8601
  plannedSeconds: number;
  /** Time the timer actually ran (pauses excluded). */
  activeSeconds: number;
  /** Task with the most time in this session (the one credited). Null for breaks. */
  task: { id: string; title: string } | null;
  /** Focus sessions only: every stretch of work with its task, in order. Shows mid-session task switches. */
  segments?: TaskSegment[];
  /** Focus sessions only: minutes per task, most first. */
  taskTime?: TaskTime[];
  location: {
    /** Saved place chosen on the timer page. */
    placeId: string | null;
    label: string | null;
    lat?: number;
    lon?: number;
    accuracyM?: number;
  } | null;
  /** Relaxation activity whose guide was open during a break, if any. */
  breakActivityId: string | null;
  /** Breaks only: what the user logged as done during the break, plus an optional note. */
  breakLog?: { done: { id: string; title: string }[]; note: string | null };
}
