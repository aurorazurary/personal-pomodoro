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
