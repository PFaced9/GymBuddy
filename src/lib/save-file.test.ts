import { afterEach, describe, expect, it, vi } from "vitest";
import { saveTextFile } from "./save-file";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36";

/** Stubs the browser pieces saveTextFile touches and records what it did. */
function browser(nav: Record<string, unknown>) {
  const clicks: string[] = [];
  vi.stubGlobal("navigator", nav);
  vi.stubGlobal("document", { createElement: () => { const a: Record<string, unknown> = {}; a.click = () => clicks.push(String(a.download)); return a; } });
  return { clicks };
}

afterEach(() => vi.unstubAllGlobals());

describe("saveTextFile on the web", () => {
  it("offers an iPhone the share sheet (Save to Files / iCloud Drive) with the backup attached as a file", async () => {
    const shared: ShareData[] = [];
    const { clicks } = browser({
      userAgent: IPHONE, maxTouchPoints: 5,
      canShare: () => true,
      share: async (d: ShareData) => { shared.push(d); },
    });
    expect(await saveTextFile("backup.json", '{"a":1}')).toBe("shared");
    expect(shared).toHaveLength(1);
    expect(shared[0].files?.[0].name).toBe("backup.json");
    expect(await shared[0].files?.[0].text()).toBe('{"a":1}');
    expect(clicks).toEqual([]); // no second, duplicate download
  });

  it("treats closing the share sheet as a cancel, not a failure and not a silent download", async () => {
    const { clicks } = browser({
      userAgent: IPHONE, maxTouchPoints: 5,
      canShare: () => true,
      share: async () => { throw Object.assign(new Error("cancelled"), { name: "AbortError" }); },
    });
    expect(await saveTextFile("backup.json", "{}")).toBe("cancelled");
    expect(clicks).toEqual([]);
  });

  it("falls back to a normal download if the share sheet refuses (e.g. the tap's permission window expired)", async () => {
    const { clicks } = browser({
      userAgent: IPHONE, maxTouchPoints: 5,
      canShare: () => true,
      share: async () => { throw Object.assign(new Error("needs a gesture"), { name: "NotAllowedError" }); },
    });
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined }));
    expect(await saveTextFile("backup.json", "{}")).toBe("downloaded");
    expect(clicks).toEqual(["backup.json"]);
  });

  it("keeps the plain download on a laptop even if the browser could share files", async () => {
    const share = vi.fn();
    const { clicks } = browser({ userAgent: DESKTOP, maxTouchPoints: 0, canShare: () => true, share });
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined }));
    expect(await saveTextFile("backup.json", "{}")).toBe("downloaded");
    expect(share).not.toHaveBeenCalled();
    expect(clicks).toEqual(["backup.json"]);
  });
});
