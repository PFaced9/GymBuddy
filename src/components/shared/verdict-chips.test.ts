import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { compareExercise } from "@/lib/domain/compare";
import { VerdictChips } from "./verdict-chips";

const LAST = [{ weight: 40, reps: 12 }, { weight: 40, reps: 2 }, { weight: 35, reps: 8 }];
const TODAY = [{ weight: 45, reps: 6 }, { weight: 40, reps: 8 }, { weight: 40, reps: 8 }];

describe("VerdictChips", () => {
  it("keeps the e1RM trade-off visible after the workout", () => {
    const out = renderToStaticMarkup(createElement(VerdictChips, { compare: compareExercise(TODAY, LAST) }));
    expect(out).toContain("Top weight +5 kg");
    expect(out).toContain("e1RM −2 kg");
  });

  it("renders nothing without a comparison", () => {
    expect(renderToStaticMarkup(createElement(VerdictChips, { compare: null }))).toBe("");
  });
});
