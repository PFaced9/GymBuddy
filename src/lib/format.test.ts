import { describe, expect, it } from "vitest";
import { fmtPct, fmtSignedKg, fmtVolume, volumeParts } from "./format";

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
