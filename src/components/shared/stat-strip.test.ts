import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatStrip } from "./stat-strip";

const html = (items: Parameters<typeof StatStrip>[0]["items"]) => renderToStaticMarkup(createElement(StatStrip, { items }));

describe("StatStrip", () => {
  it("keeps the unit out of the figure so a long number can never be pushed out of its box", () => {
    const out = html([{ label: "Volume", value: "9,074", unit: "kg", hint: "this week" }]);
    expect(out).toMatch(/>9,074</); // the figure stands alone in its element
    expect(out).toContain("kg · this week");
    expect(out).not.toMatch(/9,074\s*kg/); // unit is never glued to the number
  });

  it("renders every item with its label, and one column per item", () => {
    const out = html([
      { label: "Sessions", value: "2", hint: "this week" },
      { label: "Volume", value: "9,074", unit: "kg", hint: "this week" },
      { label: "PRs", value: "5", hint: "this week" },
    ]);
    for (const l of ["Sessions", "Volume", "PRs"]) expect(out).toContain(l);
    expect(out).toContain("grid-cols-3");
  });

  it("scales a long figure down so it fits a narrow cell", () => {
    expect(html([{ label: "Volume", value: "12,450", unit: "kg" }])).toContain("text-xl");
    expect(html([{ label: "Sessions", value: "2" }])).toContain("text-2xl");
  });

  it("omits the caption line when there is neither unit nor hint", () => {
    const out = html([{ label: "Sets", value: "4" }]);
    expect(out.match(/<dd/g)?.length).toBe(1);
  });
});
