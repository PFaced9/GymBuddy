import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { compareExercise } from "@/lib/domain/compare";
import { VerdictLine } from "./verdict-line";

const LAST = [{ weight: 40, reps: 12 }, { weight: 40, reps: 2 }, { weight: 35, reps: 8 }];
const TODAY = [{ weight: 45, reps: 6 }, { weight: 40, reps: 8 }, { weight: 40, reps: 8 }];
const html = (current: typeof TODAY, last: typeof LAST | null) =>
  renderToStaticMarkup(createElement(VerdictLine, { compare: compareExercise(current, last) }));

describe("VerdictLine", () => {
  it("shows growth with the kg and percent change", () => {
    const out = html(TODAY, LAST);
    expect(out).toContain("Growth");
    expect(out).toContain("+70 kg");
    expect(out).toContain("+8.3%");
  });

  it("shows down with a minus", () => {
    const out = html(TODAY.slice(0, 1), LAST);
    expect(out).toContain("Down");
    expect(out).toContain("−570 kg");
  });

  it("shows same inside the band", () => {
    expect(html([{ weight: 850, reps: 1 }], [{ weight: 840, reps: 1 }])).toContain("Same");
  });

  it("says first time when there is nothing to compare to", () => {
    expect(html(TODAY, null)).toContain("First time");
  });

  it("says not scored for a bodyweight baseline", () => {
    const out = html(TODAY, [{ weight: 0, reps: 12 }]);
    expect(out).toContain("Not scored");
    expect(out).not.toContain("NaN");
  });
});
