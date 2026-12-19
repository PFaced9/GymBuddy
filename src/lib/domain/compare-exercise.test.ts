import { describe, expect, it } from "vitest";
import { compareExercise, liveState } from "./compare";

const LAST = [{ weight: 40, reps: 12 }, { weight: 40, reps: 2 }, { weight: 35, reps: 8 }];
const TODAY = [{ weight: 45, reps: 6 }, { weight: 40, reps: 8 }, { weight: 40, reps: 8 }];
const BASE_500 = [{ weight: 50, reps: 10 }];
const one = (weight: number) => [{ weight, reps: 1 }];

describe("compareExercise", () => {
  it("rates the bench example a growth session by weight x reps", () => {
    expect(compareExercise(TODAY, LAST)).toMatchObject({
      currentTotal: 910, lastTotal: 840, delta: 70, pct: 0.0833, verdict: "growth",
      progress: 1, toGrowth: 0, setCountDelta: 0, topWeightDelta: 5, e1rmDelta: -2,
    });
  });

  it("has no verdict without a baseline", () => {
    expect(compareExercise(TODAY, null)).toBeNull();
    expect(compareExercise(TODAY, undefined)).toBeNull();
    expect(compareExercise(TODAY, [])).toBeNull();
  });

  it("counts an extra set that raises the total as growth and reports the set delta", () => {
    const cmp = compareExercise([...TODAY, { weight: 40, reps: 5 }], LAST);
    expect(cmp?.verdict).toBe("growth");
    expect(cmp?.setCountDelta).toBe(1);
  });

  it("reports fewer sets than last time as a negative set delta", () => {
    expect(compareExercise(TODAY.slice(0, 2), LAST)?.setCountDelta).toBe(-1);
  });

  it("treats exactly +2% as same and needs 1 kg more to reach growth", () => {
    const cmp = compareExercise(one(510), BASE_500);
    expect(cmp?.verdict).toBe("same");
    expect(cmp?.toGrowth).toBe(1);
  });

  it("calls anything above +2% growth", () => {
    const cmp = compareExercise(one(511), BASE_500);
    expect(cmp?.verdict).toBe("growth");
    expect(cmp?.toGrowth).toBe(0);
  });

  it("treats exactly -2% as same and anything below as down", () => {
    expect(compareExercise(one(490), BASE_500)?.verdict).toBe("same");
    expect(compareExercise(one(489), BASE_500)?.verdict).toBe("down");
  });

  it("does not let float noise push an exact +2% total out of same", () => {
    expect(compareExercise(one(856.8), one(840))?.verdict).toBe("same");
  });

  it("keeps progress short of full until growth is actually earned", () => {
    expect(compareExercise(one(500), BASE_500)?.progress).toBeLessThan(1);
    expect(compareExercise(one(510), BASE_500)?.progress).toBeLessThan(1); // exactly +2% is still "same"
    expect(compareExercise(one(511), BASE_500)?.progress).toBe(1);
  });

  it("scores nothing when last time had no weight (bodyweight)", () => {
    const cmp = compareExercise(TODAY, [{ weight: 0, reps: 12 }]);
    expect(cmp).toMatchObject({ verdict: null, pct: null, progress: null, toGrowth: null, lastTotal: 0 });
    expect(JSON.stringify(cmp)).not.toContain("NaN");
  });

  it("falls back from growth when a set is unticked", () => {
    const full = compareExercise(TODAY, LAST);
    const unticked = compareExercise(TODAY.slice(0, 1), LAST);
    expect(full?.verdict).toBe("growth");
    expect(unticked?.verdict).toBe("down");
    expect(unticked?.toGrowth).toBeGreaterThan(0);
  });
});

describe("liveState", () => {
  it("is no-baseline without history", () => {
    expect(liveState(null)).toBe("no-baseline");
  });

  it("is not-scored for a bodyweight baseline", () => {
    expect(liveState(compareExercise(TODAY, [{ weight: 0, reps: 12 }]))).toBe("not-scored");
  });

  it("is chasing, never down, while below last time", () => {
    expect(compareExercise(TODAY.slice(0, 1), LAST)?.verdict).toBe("down");
    expect(liveState(compareExercise(TODAY.slice(0, 1), LAST))).toBe("chasing");
    expect(liveState(compareExercise([], LAST))).toBe("chasing");
  });

  it("is chasing, never same, within the band", () => {
    expect(liveState(compareExercise(one(510), BASE_500))).toBe("chasing");
  });

  it("is growth once the total clears the band", () => {
    expect(liveState(compareExercise(TODAY, LAST))).toBe("growth");
  });
});
