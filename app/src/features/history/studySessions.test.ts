import { describe, expect, it } from "vitest";
import { buildStudySessions } from "./studySessions";
import type { SessionRecord, TaskSegment } from "./types";

const at = (min: number) => new Date(Date.UTC(2026, 9, 5, 9, 0) + min * 60_000).toISOString();

const seg = (task: string | null, from: number, to: number): TaskSegment => ({
  taskId: task,
  taskTitle: task && task.toUpperCase(),
  startedAt: at(from),
  endedAt: at(to),
  seconds: (to - from) * 60,
  minutes: to - from,
});

const focus = (id: string, segments: TaskSegment[], place: string | null = null): SessionRecord => ({
  id,
  mode: "focus",
  status: "completed",
  startedAt: segments[0].startedAt,
  endedAt: segments[segments.length - 1].endedAt,
  plannedSeconds: 1500,
  activeSeconds: segments.reduce((n, s) => n + s.seconds, 0),
  task: null,
  segments,
  location: place ? { placeId: null, label: place } : null,
  breakActivityId: null,
});

const shortBreak = (id: string, from: number, to: number): SessionRecord => ({
  ...focus(id, [seg(null, from, to)]),
  mode: "short",
  segments: undefined,
});

describe("buildStudySessions", () => {
  it("joins back-to-back pomodoros on the same task, across breaks", () => {
    const log = [focus("p1", [seg("a", 0, 25)], "Library"), shortBreak("b1", 25, 30), focus("p2", [seg("a", 30, 55)], "Library")];
    const [s] = buildStudySessions(log);
    expect(buildStudySessions(log)).toHaveLength(1);
    expect(s).toMatchObject({ id: "p1#0", taskId: "a", focusSeconds: 50 * 60, timerSessionIds: ["p1", "p2"], places: ["Library"] });
  });

  it("splits when the task changes mid-pomodoro", () => {
    const log = [focus("p1", [seg("a", 0, 10), seg("b", 10, 25)]), focus("p2", [seg("b", 30, 55)])];
    const sessions = buildStudySessions(log);
    expect(sessions.map((s) => [s.taskId, s.focusSeconds / 60, s.timerSessionIds])).toEqual([
      ["b", 40, ["p1", "p2"]],
      ["a", 10, ["p1"]],
    ]);
  });

  it("splits when the gap is too long", () => {
    const log = [focus("p1", [seg("a", 0, 25)]), focus("p2", [seg("a", 120, 145)])];
    expect(buildStudySessions(log)).toHaveLength(2);
  });

  it("handles old records without segments", () => {
    const old: SessionRecord = { ...focus("old", [seg("a", 0, 25)]), segments: undefined, task: { id: "a", title: "A" } };
    expect(buildStudySessions([old])[0]).toMatchObject({ taskId: "a", focusSeconds: 1500 });
  });
});
