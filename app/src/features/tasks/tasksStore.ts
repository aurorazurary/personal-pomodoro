import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Task {
  id: string;
  title: string;
  /** Estimated number of focus sessions. */
  estimate: number;
  /** Focus sessions completed while this task was active. */
  completed: number;
  finished: boolean;
  createdAt: string;
}

interface TasksStore {
  tasks: Task[];
  activeTaskId: string | null;
  add: (title: string, estimate: number) => void;
  remove: (id: string) => void;
  toggleFinished: (id: string) => void;
  /** Manual edit of a task's title or session counts. */
  update: (id: string, patch: Partial<Pick<Task, "title" | "estimate" | "completed">>) => void;
  setActive: (id: string | null) => void;
  /** Credit one completed focus session to a task. */
  credit: (id: string) => void;
  clearFinished: () => void;
  /**
   * Merge tasks from a backup. Tasks you already have (same id) are kept as they are; new ones are
   * appended. The backup's active task is used only if you have none. Returns how many were added.
   */
  importMany: (incoming: Task[], activeTaskId: string | null) => number;
}

export const useTasksStore = create<TasksStore>()(
  persist(
    (set, get) => ({
      tasks: [],
      activeTaskId: null,
      add: (title, estimate) =>
        set((s) => {
          const task: Task = {
            id: crypto.randomUUID(),
            title,
            estimate,
            completed: 0,
            finished: false,
            createdAt: new Date().toISOString(),
          };
          return { tasks: [...s.tasks, task], activeTaskId: s.activeTaskId ?? task.id };
        }),
      remove: (id) =>
        set((s) => ({
          tasks: s.tasks.filter((t) => t.id !== id),
          activeTaskId: s.activeTaskId === id ? null : s.activeTaskId,
        })),
      toggleFinished: (id) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, finished: !t.finished } : t)) })),
      update: (id, patch) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      setActive: (id) => set({ activeTaskId: id }),
      credit: (id) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, completed: t.completed + 1 } : t)) })),
      clearFinished: () =>
        set((s) => {
          const tasks = s.tasks.filter((t) => !t.finished);
          const activeTaskId = tasks.some((t) => t.id === s.activeTaskId) ? s.activeTaskId : null;
          return { tasks, activeTaskId };
        }),
      importMany: (incoming, activeTaskId) => {
        const { tasks, activeTaskId: current } = get();
        const known = new Set(tasks.map((t) => t.id));
        const added = incoming.filter((t) => !known.has(t.id));
        const merged = [...tasks, ...added];
        const active = current ?? (merged.some((t) => t.id === activeTaskId) ? activeTaskId : null);
        set({ tasks: merged, activeTaskId: active });
        return added.length;
      },
    }),
    { name: "pomodoro.tasks", version: 1 },
  ),
);

export const selectActiveTask = (s: TasksStore) => s.tasks.find((t) => t.id === s.activeTaskId) ?? null;
