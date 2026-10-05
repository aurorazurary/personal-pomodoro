import { describe, expect, it } from "vitest";
import { closeSegment, primaryTask, summariseTaskTime, toTaskSegments } from "./segments";

const T0 = Date.UTC(2026, 9, 5, 9, 0, 0);
const min = (n: number) => n * 60_000;

describe("task segments", () => {
  it("records a mid-session switch and credits the task with the most time", () => {
    let raw = closeSegment([], { taskId: "a", taskTitle: "Read notes", startedAt: T0 }, T0 + min(10));
    raw = closeSegment(raw, { taskId: "b", taskTitle: "Tutorial", startedAt: T0 + min(10) }, T0 + min(25));
    const segments = toTaskSegments(raw);
    expect(segments.map((s) => [s.taskTitle, s.minutes])).toEqual([
      ["Read notes", 10],
      ["Tutorial", 15],
    ]);

    const time = summariseTaskTime(segments);
    expect(time.map((t) => [t.taskId, t.minutes])).toEqual([
      ["b", 15],
      ["a", 10],
    ]);
    expect(primaryTask(time)).toEqual({ id: "b", title: "Tutorial" });
  });

  it("merges time when the same task appears twice (e.g. around a pause)", () => {
    let raw = closeSegment([], { taskId: "a", taskTitle: "A", startedAt: T0 }, T0 + min(5));
    raw = closeSegment(raw, { taskId: "a", taskTitle: "A", startedAt: T0 + min(8) }, T0 + min(28));
    expect(summariseTaskTime(toTaskSegments(raw))).toEqual([{ taskId: "a", taskTitle: "A", seconds: 1500, minutes: 25 }]);
  });

  it("drops zero-length segments and ignores 'no task' when crediting", () => {
    expect(closeSegment([], { taskId: "a", taskTitle: "A", startedAt: T0 }, T0)).toEqual([]);
    const time = summariseTaskTime(
      toTaskSegments([
        { taskId: null, taskTitle: null, startedAt: T0, endedAt: T0 + min(20) },
        { taskId: "a", taskTitle: "A", startedAt: T0 + min(20), endedAt: T0 + min(25) },
      ]),
    );
    expect(primaryTask(time)).toEqual({ id: "a", title: "A" });
  });
});
