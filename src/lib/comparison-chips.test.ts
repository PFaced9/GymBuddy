import { describe, expect, it } from "vitest";
import { comparisonChips } from "./comparison-chips";
import { compareExercise } from "./domain/compare";

const LAST = [{ weight: 40, reps: 12 }, { weight: 40, reps: 2 }, { weight: 35, reps: 8 }];
const TODAY = [{ weight: 45, reps: 6 }, { weight: 40, reps: 8 }, { weight: 40, reps: 8 }];
const chips = (current: typeof TODAY, mode: "live" | "final", last: typeof LAST = LAST) => {
  const cmp = compareExercise(current, last);
  return cmp ? comparisonChips(cmp, mode) : [];
};

describe("comparisonChips", () => {
  it("lists the trade-offs behind a growth verdict, omitting zero changes", () => {
    expect(chips(TODAY, "final")).toEqual(["Top weight +5 kg", "e1RM −2 kg"]);
    expect(chips(TODAY, "live")).toEqual(["Top weight +5 kg", "e1RM −2 kg"]);
  });

  it("shows fewer sets only once the workout is finished", () => {
    expect(chips(TODAY.slice(0, 2), "final")).toContain("−1 set");
    expect(chips(TODAY.slice(0, 2), "live").join()).not.toMatch(/set/);
  });

  it("shows an extra set in both modes", () => {
    const more = [...TODAY, { weight: 40, reps: 5 }];
    expect(chips(more, "live")).toContain("+1 set");
    expect(chips(more, "final")).toContain("+1 set");
  });

  it("shows nothing while no set has been ticked", () => {
    expect(chips([], "live")).toEqual([]);
  });

  it("shows nothing when the baseline has no weight", () => {
    expect(chips(TODAY, "final", [{ weight: 0, reps: 12 }])).toEqual([]);
  });
});
