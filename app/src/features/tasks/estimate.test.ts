import { describe, expect, it } from "vitest";
import { estimateRemaining } from "./estimate";
import type { Task } from "./tasksStore";

const task = (estimate: number, completed: number, finished = false): Task => ({
  id: crypto.randomUUID(),
  title: "t",
  estimate,
  completed,
  finished,
  createdAt: "",
});

describe("estimateRemaining", () => {
  it("sums open sessions and adds short breaks between them", () => {
    expect(estimateRemaining([task(3, 1), task(1, 0)], 25, 5)).toEqual({ sessionsLeft: 3, minutesLeft: 85 });
  });

  it("ignores finished and over-run tasks", () => {
    expect(estimateRemaining([task(2, 0, true), task(1, 3)], 25, 5)).toEqual({ sessionsLeft: 0, minutesLeft: 0 });
  });
});
