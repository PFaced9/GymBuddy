import { describe, expect, it } from "vitest";
import { fmtPct, fmtSignedKg } from "./format";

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
