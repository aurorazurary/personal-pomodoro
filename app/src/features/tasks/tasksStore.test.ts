import { beforeEach, describe, expect, it } from "vitest";
import { useTasksStore, type Task } from "./tasksStore";

const task = (id: string, title: string, completed = 0): Task => ({
  id,
  title,
  estimate: 2,
  completed,
  finished: false,
  createdAt: "",
});

describe("tasks importMany (restore from backup)", () => {
  beforeEach(() => useTasksStore.setState({ tasks: [], activeTaskId: null }));

  it("adds new tasks and keeps existing ones untouched", () => {
    useTasksStore.setState({ tasks: [task("a", "Mine, edited", 3)], activeTaskId: "a" });
    const added = useTasksStore.getState().importMany([task("a", "Old title", 0), task("b", "From backup")], "b");

    const { tasks, activeTaskId } = useTasksStore.getState();
    expect(added).toBe(1);
    expect(tasks.map((t) => [t.id, t.title, t.completed])).toEqual([
      ["a", "Mine, edited", 3],
      ["b", "From backup", 0],
    ]);
    expect(activeTaskId).toBe("a"); // your active task wins
  });

  it("uses the backup's active task when you have none", () => {
    useTasksStore.getState().importMany([task("b", "From backup")], "b");
    expect(useTasksStore.getState().activeTaskId).toBe("b");
  });
});
