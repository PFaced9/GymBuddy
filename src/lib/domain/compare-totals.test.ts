import { describe, expect, it } from "vitest";
import { compareTotals } from "./compare";

describe("compareTotals", () => {
  it("calls a higher total growth and reports the change", () => {
    const c = compareTotals(910, 840);
    expect(c).toMatchObject({ delta: 70, pct: 0.0833, verdict: "growth", progress: 1, toGrowth: 0 });
  });

  it("treats exactly +2% as same and asks for 1 more kg; just past it is growth", () => {
    const at = compareTotals(1020, 1000);
    expect(at.verdict).toBe("same");
    expect(at.toGrowth).toBe(1);
    expect(at.progress).toBeLessThan(1);
    expect(compareTotals(1021, 1000).verdict).toBe("growth");
  });

  it("treats exactly -2% as same and below that as down", () => {
    expect(compareTotals(980, 1000).verdict).toBe("same");
    expect(compareTotals(979, 1000).verdict).toBe("down");
  });

  it("scores nothing against a baseline with no weight, but still reports the delta", () => {
    expect(compareTotals(500, 0)).toEqual({ delta: 500, pct: null, verdict: null, progress: null, toGrowth: null });
  });

  it("shows zero progress when nothing has been lifted yet", () => {
    const c = compareTotals(0, 840);
    expect(c.verdict).toBe("down");
    expect(c.progress).toBe(0);
    expect(c.toGrowth).toBe(857);
  });

  it("absorbs floating point noise at the band edge", () => {
    expect(compareTotals(0.1 * 3 * 1000 * 1.02, 0.1 * 3 * 1000).verdict).toBe("same");
  });
});
