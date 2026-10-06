import { describe, expect, it } from "vitest";
import { toBreakLog } from "./breakLog";

describe("toBreakLog", () => {
  it("keeps ticked items in order with their titles, plus a trimmed note", () => {
    expect(toBreakLog(["slow-breathing", "water"], "  walked to the vending machine ")).toEqual({
      done: [
        { id: "slow-breathing", title: "Slow paced breathing" },
        { id: "water", title: "Drank water" },
      ],
      note: "walked to the vending machine",
    });
  });

  it("drops unknown ids and returns null when nothing was logged", () => {
    expect(toBreakLog(["not-a-thing"], "   ")).toBeNull();
    expect(toBreakLog([], "")).toBeNull();
  });

  it("caps the note length", () => {
    expect(toBreakLog([], "x".repeat(500))?.note).toHaveLength(140);
  });
});
