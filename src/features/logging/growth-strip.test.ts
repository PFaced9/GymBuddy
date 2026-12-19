import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { compareExercise } from "@/lib/domain/compare";
import { GrowthStrip } from "./growth-strip";

const LAST = [{ weight: 40, reps: 12 }, { weight: 40, reps: 2 }, { weight: 35, reps: 8 }];
const TODAY = [{ weight: 45, reps: 6 }, { weight: 40, reps: 8 }, { weight: 40, reps: 8 }];
const html = (current: typeof TODAY, last: typeof LAST | null) =>
  renderToStaticMarkup(createElement(GrowthStrip, { cmp: compareExercise(current, last) }));

describe("GrowthStrip", () => {
  it("shows the earned growth verdict with the total, delta and percent", () => {
    const out = html(TODAY, LAST);
    expect(out).toContain("Growth");
    expect(out).toContain("+70 kg");
    expect(out).toContain("+8.3%");
    expect(out).toContain("910");
    expect(out).toContain("840 kg");
  });

  it("shows the neutral top-weight and e1RM chips next to a growth verdict", () => {
    const out = html(TODAY, LAST);
    expect(out).toContain("Top weight +5 kg");
    expect(out).toContain("e1RM −2 kg");
  });

  it("only chases while below last time: no Down, no Same, kg left to beat", () => {
    const out = html(TODAY.slice(0, 1), LAST);
    expect(out).toContain("to beat last time");
    expect(out).not.toContain("Down");
    expect(out).not.toContain("Same");
    expect(out).not.toContain("Growth");
  });

  it("shows nothing negative before the first set is ticked", () => {
    const out = html([], LAST);
    expect(out).toContain("857 kg to beat last time");
    expect(out).not.toContain("Top weight");
    expect(out).not.toContain("e1RM");
  });

  it("tags an extra set", () => {
    expect(html([...TODAY, { weight: 40, reps: 5 }], LAST)).toContain("+1 set");
  });

  it("does not shout about fewer sets while still logging", () => {
    expect(html(TODAY.slice(0, 2), LAST)).not.toMatch(/−\d+ sets?/);
  });

  it("says so on a first-ever exercise", () => {
    expect(html(TODAY, null)).toContain("First time");
  });

  it("does not score a bodyweight baseline", () => {
    const out = renderToStaticMarkup(createElement(GrowthStrip, { cmp: compareExercise(TODAY, [{ weight: 0, reps: 12 }]) }));
    expect(out).toContain("isn&#x27;t scored");
    expect(out).not.toContain("NaN");
  });

  it("exposes progress to assistive tech", () => {
    expect(html(TODAY.slice(0, 1), LAST)).toMatch(/role="progressbar"[^>]*aria-valuenow="\d+"|aria-valuenow="\d+"[^>]*role="progressbar"/);
  });
});
