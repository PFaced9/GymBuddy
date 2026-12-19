import { describe, expect, it } from "vitest";
import { compareSet, referenceSet } from "./compare";
import { REST_CAP_SEC, restTakenSec } from "./rest";

describe("referenceSet", () => {
  const last = [{ weight: 60, reps: 8 }, { weight: 60, reps: 7 }, { weight: 57.5, reps: 8 }];
  it("matches the same set number from last time", () => {
    expect(referenceSet(last, 0)).toEqual({ weight: 60, reps: 8 });
    expect(referenceSet(last, 2)).toEqual({ weight: 57.5, reps: 8 });
  });
  it("extra sets compare against the last set you did", () => {
    expect(referenceSet(last, 5)).toEqual({ weight: 57.5, reps: 8 });
  });
  it("is null with no history", () => {
    expect(referenceSet([], 0)).toBeNull();
  });
});

describe("compareSet", () => {
  it("heavier at same reps is up", () => {
    expect(compareSet({ weight: 62.5, reps: 8 }, { weight: 60, reps: 8 })).toEqual({ weightDelta: 2.5, repsDelta: 0, verdict: "up" });
  });
  it("more reps at same weight is up", () => {
    expect(compareSet({ weight: 60, reps: 9 }, { weight: 60, reps: 8 })).toEqual({ weightDelta: 0, repsDelta: 1, verdict: "up" });
  });
  it("identical is same", () => {
    expect(compareSet({ weight: 60, reps: 8 }, { weight: 60, reps: 8 })?.verdict).toBe("same");
  });
  it("lighter or fewer reps is down", () => {
    expect(compareSet({ weight: 60, reps: 6 }, { weight: 60, reps: 8 })?.verdict).toBe("down");
  });
  it("judges a trade by estimated 1RM, not by raw weight", () => {
    // 65x5 (e1RM 75.8) vs 60x8 (76.0): heavier but fractionally weaker overall
    expect(compareSet({ weight: 65, reps: 5 }, { weight: 60, reps: 8 })).toMatchObject({ weightDelta: 5, repsDelta: -3, verdict: "down" });
    expect(compareSet({ weight: 65, reps: 6 }, { weight: 60, reps: 8 })?.verdict).toBe("up");
  });
  it("is null with nothing to compare to", () => {
    expect(compareSet({ weight: 60, reps: 8 }, null)).toBeNull();
  });
  it("floating point noise does not create fake deltas", () => {
    expect(compareSet({ weight: 62.5, reps: 8 }, { weight: 62.4, reps: 8 })?.weightDelta).toBe(0.1);
  });
});

describe("restTakenSec", () => {
  const t = (s: number) => new Date(Date.UTC(2026, 0, 1, 10, 0, s)).toISOString();
  it("is the whole seconds between two completed sets", () => {
    expect(restTakenSec(t(0), t(95))).toBe(95);
  });
  it("is null for the first set (no previous)", () => {
    expect(restTakenSec(null, t(95))).toBeNull();
  });
  it("is null past the cap — that was a break, not a rest", () => {
    expect(restTakenSec(t(0), t(REST_CAP_SEC + 1))).toBeNull();
    expect(restTakenSec(t(0), t(REST_CAP_SEC))).toBe(REST_CAP_SEC);
  });
  it("is null when the clock went backwards", () => {
    expect(restTakenSec(t(100), t(50))).toBeNull();
  });
});
