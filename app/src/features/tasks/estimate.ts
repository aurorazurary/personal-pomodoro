import type { Task } from "./tasksStore";

/** Focus sessions still to do across open (unfinished) tasks. Over-run tasks count as 0. */
export function sessionsLeft(tasks: Task[]): number {
  return tasks.filter((t) => !t.finished).reduce((n, t) => n + Math.max(0, t.estimate - t.completed), 0);
}
