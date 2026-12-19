import { describe, expect, it } from "vitest";
import { serialRunner } from "./serial";

const gate = () => { let open!: () => void; const p = new Promise<void>((r) => { open = r; }); return { p, open }; };

describe("serialRunner", () => {
  it("runs the task once for a single call", async () => {
    let runs = 0;
    const run = serialRunner(async () => ++runs);
    expect(await run()).toBe(1);
    expect(runs).toBe(1);
  });

  it("never runs two at once: a call during a run queues exactly one more run, which starts after the first ends", async () => {
    const g = gate();
    const log: string[] = [];
    let n = 0;
    const run = serialRunner(async () => { const id = ++n; log.push(`start${id}`); if (id === 1) await g.p; log.push(`end${id}`); return id; });
    const first = run();
    const second = run();
    const third = run();
    await Promise.resolve();
    expect(log).toEqual(["start1"]);
    g.open();
    expect(await first).toBe(1);
    expect(await second).toBe(2);
    expect(await third).toBe(2);
    expect(log).toEqual(["start1", "end1", "start2", "end2"]);
  });

  it("the queued run sees what changed while the first was running", async () => {
    const g = gate();
    let data = "old";
    const seen: string[] = [];
    const run = serialRunner(async () => { seen.push(data); if (seen.length === 1) await g.p; });
    const first = run();
    data = "new";
    const second = run();
    g.open();
    await Promise.all([first, second]);
    expect(seen).toEqual(["old", "new"]);
  });

  it("keeps going after a task throws", async () => {
    let n = 0;
    const run = serialRunner(async () => { if (++n === 1) throw new Error("boom"); return n; });
    await expect(run()).rejects.toThrow("boom");
    expect(await run()).toBe(2);
  });
});
