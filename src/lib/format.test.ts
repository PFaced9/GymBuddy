import { describe, expect, it } from "vitest";
import { fmtPct, fmtSignedKg, fmtTotal, fmtVolume, fmtWeekRange, volumeParts } from "./format";

describe("fmtSignedKg thousands", () => {
  it("groups thousands like the totals beside it", () => {
    expect(fmtSignedKg(2000)).toBe("+2,000 kg");
    expect(fmtSignedKg(-12345.5)).toBe("−12,345.5 kg");
  });
});

describe("fmtSignedKg", () => {
  it("signs gains and losses with a real minus", () => {
    expect(fmtSignedKg(70)).toBe("+70 kg");
    expect(fmtSignedKg(-2.5)).toBe("−2.5 kg");
  });
  it("shows zero without a sign", () => {
    expect(fmtSignedKg(0)).toBe("0 kg");
  });
});

describe("fmtPct", () => {
  it("takes a fraction and shows one decimal with a sign", () => {
    expect(fmtPct(0.0833)).toBe("+8.3%");
    expect(fmtPct(-0.04)).toBe("−4.0%");
  });
  it("shows zero, and values that round to zero, as plain 0%", () => {
    expect(fmtPct(0)).toBe("0%");
    expect(fmtPct(0.0004)).toBe("0%");
  });
});

describe("volumeParts", () => {
  it("keeps kilograms under ten tonnes, with a thousands separator", () => {
    expect(volumeParts(9074)).toEqual({ value: "9,074", unit: "kg" });
    expect(volumeParts(0)).toEqual({ value: "0", unit: "kg" });
  });
  it("switches to tonnes from 10,000 kg so the figure stays short", () => {
    expect(volumeParts(10_000)).toEqual({ value: "10.0", unit: "t" });
    expect(volumeParts(12_450)).toEqual({ value: "12.5", unit: "t" });
  });
  it("keeps fmtVolume as the joined form", () => {
    expect(fmtVolume(9074)).toBe("9,074 kg");
    expect(fmtVolume(12_450)).toBe("12.5 t");
  });
});

describe("fmtWeekRange", () => {
  it("shows a Monday-Sunday week inside one month compactly", () => {
    expect(fmtWeekRange("2026-12-07")).toBe("7–13 Dec");
  });
  it("names both months when the week spans two", () => {
    expect(fmtWeekRange("2026-11-30")).toBe("30 Nov–6 Dec");
  });
  it("handles the year boundary", () => {
    expect(fmtWeekRange("2026-12-28")).toBe("28 Dec–3 Jan");
  });
});

describe("fmtTotal", () => {
  it("rounds to one decimal and groups thousands, for headline totals", () => {
    expect(fmtTotal(2227.5)).toBe("2,227.5");
    expect(fmtTotal(2160)).toBe("2,160");
    expect(fmtTotal(910)).toBe("910");
    expect(fmtTotal(6086)).toBe("6,086");
  });
  it("never shows a trailing .0 or float noise", () => {
    expect(fmtTotal(1000.04)).toBe("1,000");
    expect(fmtTotal(0.1 + 0.2)).toBe("0.3");
  });
});
