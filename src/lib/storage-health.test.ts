import { describe, expect, it } from "vitest";
import { backupState, daysSince, isIos, needsInstall, readLastBackup, recordBackup, type KeyValueStore } from "./storage-health";

const NOW = new Date("2026-12-13T12:00:00Z");
const mem = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe("daysSince", () => {
  it("counts whole days between an ISO time and now", () => {
    expect(daysSince("2026-12-10T12:00:00Z", NOW)).toBe(3);
    expect(daysSince("2026-12-12T13:00:00Z", NOW)).toBe(0);
  });
  it("is null for missing or unparseable input", () => {
    expect(daysSince(null, NOW)).toBeNull();
    expect(daysSince("garbage", NOW)).toBeNull();
  });
});

describe("backupState", () => {
  it("says nothing needs backing up while the log is empty", () => {
    expect(backupState(null, 0, NOW)).toBe("empty");
  });
  it("flags data that was never backed up", () => {
    expect(backupState(null, 4, NOW)).toBe("never");
  });
  it("treats a backup within 7 days as fresh and an older one as stale", () => {
    expect(backupState("2026-12-07T12:00:00Z", 4, NOW)).toBe("fresh"); // 6 days
    expect(backupState("2026-12-06T12:00:00Z", 4, NOW)).toBe("stale"); // 7 days
  });
});

describe("last backup record", () => {
  it("round-trips through storage", () => {
    const s = mem();
    expect(readLastBackup(s)).toBeNull();
    recordBackup(s, NOW);
    expect(readLastBackup(s)).toBe("2026-12-13T12:00:00.000Z");
  });
  it("never throws when storage is unavailable", () => {
    const broken: KeyValueStore = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    expect(() => recordBackup(broken, NOW)).not.toThrow();
    expect(readLastBackup(broken)).toBeNull();
  });
});

describe("iPhone detection and install advice", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
  const macSafari = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
  it("recognises iPhone and iPad, including iPadOS posing as a Mac", () => {
    expect(isIos(iphone, 5)).toBe(true);
    expect(isIos(macSafari, 5)).toBe(true); // iPadOS 13+ reports a Mac UA with a touch screen
    expect(isIos(macSafari, 0)).toBe(false); // a real Mac
    expect(isIos("Mozilla/5.0 (Linux; Android 16) Chrome/130 Mobile", 5)).toBe(false);
  });
  it("only asks an iPhone that is still in the Safari tab to install", () => {
    expect(needsInstall({ ios: true, standalone: false, native: false })).toBe(true);
    expect(needsInstall({ ios: true, standalone: true, native: false })).toBe(false);
    expect(needsInstall({ ios: false, standalone: false, native: false })).toBe(false);
    expect(needsInstall({ ios: true, standalone: false, native: true })).toBe(false);
  });
});

describe("daysSince with a timestamp newer than the clock reading", () => {
  it("counts as 0 (today), never negative: the clock is read once per screen, so a backup made after that reads as 'in the future'", () => {
    expect(daysSince("2026-12-19T12:00:05.000Z", new Date("2026-12-19T12:00:00.000Z"))).toBe(0);
    expect(daysSince("2026-12-20T09:00:00.000Z", new Date("2026-12-19T12:00:00.000Z"))).toBe(0);
  });
});
