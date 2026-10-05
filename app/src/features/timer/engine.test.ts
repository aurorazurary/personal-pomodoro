import { describe, expect, it } from "vitest";
import { modeAfterSkip, nextMode, remainingMs } from "./engine";

describe("nextMode", () => {
  it("goes to a short break after focus, long break every Nth", () => {
    expect(nextMode("focus", 1, 4)).toBe("short");
    expect(nextMode("focus", 3, 4)).toBe("short");
    expect(nextMode("focus", 4, 4)).toBe("long");
    expect(nextMode("focus", 8, 4)).toBe("long");
  });

  it("does not jump to a long break when nothing has been completed", () => {
    expect(nextMode("focus", 0, 4)).toBe("short");
  });

  it("always returns to focus after a break", () => {
    expect(nextMode("short", 2, 4)).toBe("focus");
    expect(nextMode("long", 4, 4)).toBe("focus");
  });
});

describe("modeAfterSkip", () => {
  it("skipping focus never earns a long break, even right after one", () => {
    expect(modeAfterSkip("focus")).toBe("short");
  });
  it("skipping a break returns to focus", () => {
    expect(modeAfterSkip("short")).toBe("focus");
    expect(modeAfterSkip("long")).toBe("focus");
  });
});

describe("remainingMs", () => {
  it("uses the paused value when not running", () => {
    expect(remainingMs(null, 5000, 123)).toBe(5000);
  });
  it("counts down to endAt and never goes negative", () => {
    expect(remainingMs(10_000, 0, 4_000)).toBe(6_000);
    expect(remainingMs(10_000, 0, 12_000)).toBe(0);
  });
});
