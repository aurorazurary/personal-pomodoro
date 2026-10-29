import { describe, expect, it } from "vitest";
import type { SessionRecord } from "@/features/history/types";
import { tierFor, timeByPlace } from "./placeStats";

describe("tierFor", () => {
  it("maps completed sessions onto the six bands", () => {
    expect([0, 4, 5, 19, 20, 49, 50, 99, 100, 199, 200, 1000].map(tierFor)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
  });
});

const rec = (
  mode: SessionRecord["mode"],
  minutes: number,
  placeId: string | null,
  label: string | null,
  status: SessionRecord["status"] = "completed",
): SessionRecord => ({
  id: crypto.randomUUID(),
  mode,
  status,
  startedAt: "",
  endedAt: "",
  plannedSeconds: 0,
  activeSeconds: minutes * 60,
  task: null,
  location: label ? { placeId, label } : null,
  breakActivityId: null,
});

describe("timeByPlace", () => {
  it("counts completed focus sessions per place (skipped add time only) and includes unused places", () => {
    const places = [
      { id: "lib", name: "Library" },
      { id: "home", name: "Home" },
      { id: "cafe", name: "Cafe" },
    ];
    const log = [
      ...Array.from({ length: 6 }, () => rec("focus", 25, "lib", "Library")),
      rec("focus", 10, "lib", "Library", "skipped"), // time counts, session doesn't
      rec("short", 5, "lib", "Library"), // breaks don't count
      rec("focus", 25, "home", "Home"),
      rec("focus", 25, null, null), // no place
      rec("focus", 25, "gone", "Old office"), // deleted place keeps its label
    ];
    expect(timeByPlace(log, places).map((p) => [p.name, p.sessions, Math.round(p.hours * 60), p.tier])).toEqual([
      ["Library", 6, 160, 1],
      ["Home", 1, 25, 0], // ties sort by name
      ["Old office", 1, 25, 0],
      ["Cafe", 0, 0, 0],
    ]);
  });
});
