import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { createIndexedDbRepository } from "./sessionRepository";
import type { SessionRecord } from "./types";

const record = (id: string, startedAt: string): SessionRecord => ({
  id,
  mode: "focus",
  status: "completed",
  startedAt,
  endedAt: startedAt,
  plannedSeconds: 1500,
  activeSeconds: 1500,
  task: null,
  location: null,
  breakActivityId: null,
});

describe("IndexedDB session repository", () => {
  it("stores sessions and lists newest first", async () => {
    const repo = createIndexedDbRepository();
    await repo.clear();
    await repo.add(record("a", "2026-10-05T09:00:00Z"));
    await repo.add(record("b", "2026-10-05T10:00:00Z"));
    expect((await repo.list()).map((r) => r.id)).toEqual(["b", "a"]);

    await repo.clear();
    expect(await repo.list()).toEqual([]);
  });
});

describe("renamePlace", () => {
  it("updates the stored place name on that place's sessions only", async () => {
    const repo = createIndexedDbRepository();
    await repo.clear();
    const at = (id: string, placeId: string, label: string) => ({
      ...record(id, `2026-10-06T0${id.length}:00:00Z`),
      location: { placeId, label },
    });
    await repo.importMany([at("a", "lib", "Library"), at("bb", "lib", "Library"), at("ccc", "home", "Home")]);
    expect(await repo.renamePlace("lib", "COM1 library")).toBe(2);
    const labels = Object.fromEntries((await repo.list()).map((r) => [r.id, r.location?.label]));
    expect(labels).toEqual({ a: "COM1 library", bb: "COM1 library", ccc: "Home" });
  });
});
