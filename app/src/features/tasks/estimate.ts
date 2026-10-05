import type { Task } from "./tasksStore";

export interface RemainingEstimate {
  sessionsLeft: number;
  minutesLeft: number;
}

/** Focus sessions still to do across open tasks, and the time that takes with short breaks in between. */
export function estimateRemaining(tasks: Task[], focusMin: number, shortMin: number): RemainingEstimate {
  const sessionsLeft = tasks
    .filter((t) => !t.finished)
    .reduce((n, t) => n + Math.max(0, t.estimate - t.completed), 0);
  const minutesLeft = sessionsLeft * focusMin + Math.max(0, sessionsLeft - 1) * shortMin;
  return { sessionsLeft, minutesLeft };
}
