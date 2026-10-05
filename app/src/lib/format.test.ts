import { describe, expect, it } from "vitest";
import { formatClock, formatMinutes } from "./format";

describe("formatClock", () => {
  it("rounds partial seconds up", () => {
    expect(formatClock(25 * 60 * 1000)).toBe("25:00");
    expect(formatClock(1)).toBe("00:01");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-500)).toBe("00:00");
  });
});

describe("formatMinutes", () => {
  it("switches to hours past 60 minutes", () => {
    expect(formatMinutes(25 * 60)).toBe("25 min");
    expect(formatMinutes(95 * 60)).toBe("1 h 35 min");
  });
});
