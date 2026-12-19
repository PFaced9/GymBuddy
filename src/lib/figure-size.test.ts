import { describe, expect, it } from "vitest";
import { figureSize } from "./figure-size";

describe("figureSize", () => {
  it("narrow tiles (three across): full size for short figures, smaller as the figure grows", () => {
    expect(figureSize("5", "narrow")).toBe("text-2xl");
    expect(figureSize("9,074", "narrow")).toBe("text-2xl");
    expect(figureSize("12,450", "narrow")).toBe("text-xl");
    expect(figureSize("123,456", "narrow")).toBe("text-lg");
  });
  it("wide tiles (two across): large figures, stepping down for long ones", () => {
    expect(figureSize("96", "wide")).toBe("text-3xl");
    expect(figureSize("12,450", "wide")).toBe("text-3xl");
    expect(figureSize("123,456", "wide")).toBe("text-2xl");
    expect(figureSize("1,234,567", "wide")).toBe("text-xl");
  });
  it("counts the comma and decimal point, because they take room too", () => {
    expect(figureSize("10.5", "narrow")).toBe("text-2xl");
    expect(figureSize("99,999.9", "narrow")).toBe("text-lg");
  });
});
