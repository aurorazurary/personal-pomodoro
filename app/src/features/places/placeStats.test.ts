import { describe, expect, it } from "vitest";
import type { SessionRecord } from "@/features/history/types";
import { tierFor, timeByPlace } from "./placeStats";

describe("tierFor", () => {
  it("maps hours onto the six bands", () => {
    expect([0, 9.9, 10, 49, 50, 99, 100, 249, 250, 499, 500, 2000].map(tierFor)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
  });
});

const rec = (mode: SessionRecord["mode"], hours: number, placeId: string | null, label: string | null): SessionRecord => ({
  id: crypto.randomUUID(),
  mode,
  status: "completed",
  startedAt: "",
  endedAt: "",
  plannedSeconds: 0,
  activeSeconds: hours * 3600,
  task: null,
  location: label ? { placeId, label } : null,
  breakActivityId: null,
});

describe("timeByPlace", () => {
  it("sums focus time per place and includes unused saved places", () => {
    const places = [
      { id: "lib", name: "Library" },
      { id: "home", name: "Home" },
      { id: "cafe", name: "Cafe" },
    ];
    const log = [
      rec("focus", 8, "lib", "Library"),
      rec("focus", 4, "lib", "Library"),
      rec("short", 5, "lib", "Library"), // breaks don't count
      rec("focus", 2, "home", "Home"),
      rec("focus", 1, null, null), // no place
      rec("focus", 3, "gone", "Old office"), // deleted place keeps its label
    ];
    expect(timeByPlace(log, places).map((p) => [p.name, p.hours, p.sessions, p.tier])).toEqual([
      ["Library", 12, 2, 1],
      ["Old office", 3, 1, 0],
      ["Home", 2, 1, 0],
      ["Cafe", 0, 0, 0],
    ]);
  });
});
