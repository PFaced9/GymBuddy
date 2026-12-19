import { describe, expect, it } from "vitest";
import { e1rm } from "@/lib/domain/e1rm";
import { exerciseSessions, exerciseVolumeTrend, sessionExerciseVerdicts, type SetFact } from "./index";

let n = 0;
const fact = (sessionId: string, startedAt: string, exerciseId: string, setNumber: number, weight: number, reps: number): SetFact => ({
  setId: `set-${++n}`, sessionId, startedAt, exerciseId, muscleGroup: "chest", setNumber, weight, reps,
  volume: weight * reps, e1rm: e1rm(weight, reps), note: "", restSec: null,
});
const sets = (sessionId: string, startedAt: string, exerciseId: string, list: [number, number][]) =>
  list.map(([w, r], i) => fact(sessionId, startedAt, exerciseId, i + 1, w, r));

const S1 = "2026-12-01T18:00:00.000Z";
const S2 = "2026-12-08T18:00:00.000Z";
const S3 = "2026-12-15T18:00:00.000Z";
const bench = [
  ...sets("s1", S1, "bench", [[40, 12], [40, 2], [35, 8]]),
  ...sets("s2", S2, "bench", [[45, 6], [40, 8], [40, 8]]),
  ...sets("s3", S3, "bench", [[40, 5], [40, 5]]),
];

describe("exerciseSessions verdict", () => {
  it("has no comparison for the first session, then judges each by weight x reps", () => {
    const rows = exerciseSessions(bench, "bench");
    expect(rows.map((r) => r.sessionId)).toEqual(["s1", "s2", "s3"]);
    expect(rows[0].compare).toBeNull();
    expect(rows[1].compare).toMatchObject({ verdict: "growth", delta: 70, lastTotal: 840, currentTotal: 910 });
    expect(rows[2].compare?.verdict).toBe("down");
  });

  it("compares an old session to its own predecessor, not to the latest session", () => {
    const s2 = exerciseSessions(bench, "bench").find((r) => r.sessionId === "s2");
    expect(s2?.compare?.lastTotal).toBe(840);
  });
});

describe("exerciseVolumeTrend", () => {
  it("is total weight x reps per session, oldest first", () => {
    expect(exerciseVolumeTrend(bench, "bench")).toEqual([840, 910, 400]);
  });

  it("can leave out the open session so a partial workout does not look like a crash", () => {
    expect(exerciseVolumeTrend(bench, "bench", "s3")).toEqual([840, 910]);
  });
});

describe("sessionExerciseVerdicts", () => {
  it("returns one verdict per exercise in the session, in order of appearance", () => {
    const facts = [...bench, ...sets("s2", S2, "squat", [[60, 8], [60, 8]])];
    const out = sessionExerciseVerdicts(facts, "s2");
    expect(out.map((o) => o.exerciseId)).toEqual(["bench", "squat"]);
    expect(out[0].compare?.verdict).toBe("growth");
    expect(out[1].compare).toBeNull(); // first squat session ever: nothing to compare to
  });

  it("is empty for a session with no sets", () => {
    expect(sessionExerciseVerdicts(bench, "missing")).toEqual([]);
  });
});
