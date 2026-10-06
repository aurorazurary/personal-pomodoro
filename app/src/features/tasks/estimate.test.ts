import { describe, expect, it } from "vitest";
import { sessionsLeft } from "./estimate";
import type { Task } from "./tasksStore";

const task = (estimate: number, completed: number, finished = false): Task => ({
  id: crypto.randomUUID(),
  title: "t",
  estimate,
  completed,
  finished,
  createdAt: "",
});

describe("sessionsLeft", () => {
  it("sums the sessions still to do on open tasks", () => {
    expect(sessionsLeft([task(3, 1), task(1, 0)])).toBe(3);
  });

  it("ignores finished and over-run tasks", () => {
    expect(sessionsLeft([task(2, 0, true), task(1, 3)])).toBe(0);
  });
});
