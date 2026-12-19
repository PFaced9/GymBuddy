import { addDays, startOfWeek, subWeeks } from "date-fns";
import type { Exercise, Session, SessionSet, Split, SplitDay, SplitDayExercise } from "@/lib/types";
import { SEED_EXERCISE_DEFS, SEED_EXERCISES, exerciseId } from "./exercises";
import { STARTER_SPLITS } from "./splits";
import { deterministicUuid, mulberry32 } from "./ids";

export interface DemoOptions {
  ownerId: string;
  now: Date;
  /** Calendar weeks of history to generate, ending with the current week. */
  weeks?: number;
  seed?: number;
  /** Which starter split the user trains and has active. */
  activeSplitKey?: string;
}

export interface DemoData {
  exercises: Exercise[];
  splits: Split[];
  splitDays: SplitDay[];
  splitDayExercises: SplitDayExercise[];
  sessions: Session[];
  sessionSets: SessionSet[];
}

/** The user's own copies of every starter split (what "Use this split" would clone). */
export function buildUserSplits(ownerId: string, activeKey: string, now: Date) {
  const splits: Split[] = [];
  const splitDays: SplitDay[] = [];
  const splitDayExercises: SplitDayExercise[] = [];
  for (const tpl of STARTER_SPLITS) {
    const splitId = deterministicUuid(`split:${ownerId}:${tpl.key}`);
    const isActive = tpl.key === activeKey;
    splits.push({
      id: splitId, ownerId, name: tpl.name, isActive,
      targetDaysPerWeek: tpl.targetDaysPerWeek,
      activatedAt: isActive ? subWeeks(now, 20).toISOString() : null,
    });
    tpl.days.forEach((day, di) => {
      const dayId = deterministicUuid(`day:${splitId}:${di}`);
      splitDays.push({ id: dayId, splitId, name: day.name, position: di });
      day.exercises.forEach((ex, ei) => {
        splitDayExercises.push({
          id: deterministicUuid(`dayex:${dayId}:${ei}`),
          splitDayId: dayId, exerciseId: exerciseId(ex.name),
          position: ei, targetSets: ex.sets, targetReps: ex.reps,
        });
      });
    });
  }
  return { splits, splitDays, splitDayExercises };
}

/**
 * Realistic fake training history: Mon/Wed/Fri-ish with jitter, ~12% skipped sessions
 * (so adherence isn't flat), rotation through the active split, and double progression
 * (reps climb inside a range, then the weight jumps) so e1RM trends upward.
 */
export function generateDemoData(opts: DemoOptions): DemoData {
  const { ownerId, now, weeks = 12, seed = 7, activeSplitKey = "ppl" } = opts;
  const rng = mulberry32(seed);
  const { splits, splitDays, splitDayExercises } = buildUserSplits(ownerId, activeSplitKey, now);
  const active = splits.find((s) => s.isActive);
  if (!active) throw new Error(`no starter split with key ${activeSplitKey}`);
  const days = splitDays.filter((d) => d.splitId === active.id).sort((a, b) => a.position - b.position);

  const defByName = new Map(SEED_EXERCISE_DEFS.map((d) => [exerciseId(d.name), d]));
  const state = new Map<string, { weight: number; reps: number; stall: number }>();

  const sessions: Session[] = [];
  const sessionSets: SessionSet[] = [];
  const thisMonday = startOfWeek(now, { weekStartsOn: 1 });
  let rotation = 0;

  for (let w = weeks - 1; w >= 0; w--) {
    const weekStart = subWeeks(thisMonday, w);
    const offsets = [0, 2, 4].map((o) => o + (rng() < 0.25 ? 1 : 0));
    for (const off of offsets) {
      if (rng() < 0.12) continue; // missed session: rotation does not advance
      const date = addDays(weekStart, off);
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 17, 30 + Math.floor(rng() * 90));
      if (start >= now) continue;
      const durationMin = 50 + Math.floor(rng() * 30);
      const end = new Date(Math.min(start.getTime() + durationMin * 60_000, now.getTime()));

      const day = days[rotation % days.length];
      rotation += 1;
      const dayExercises = splitDayExercises
        .filter((e) => e.splitDayId === day.id)
        .sort((a, b) => a.position - b.position);

      const sessionId = deterministicUuid(`session:${ownerId}:${sessions.length}`);
      const badDay = rng() < 0.1;
      dayExercises.forEach((de, ei) => {
        const def = defByName.get(de.exerciseId);
        if (!def) return;
        const [lo, hi] = def.heavy ? [5, 7] : [8, 11];
        const st = state.get(de.exerciseId) ?? { weight: def.base, reps: lo, stall: 0 };
        let prev = Math.max(lo - 2, st.reps - (badDay ? 2 : rng() < 0.35 ? 1 : 0));
        const setCount = Math.max(2, de.targetSets + (rng() < 0.12 ? -1 : rng() < 0.12 ? 1 : 0));
        for (let n = 1; n <= setCount; n++) {
          const reps = n === 1 ? prev : Math.max(Math.max(lo - 3, 3), prev - (rng() < 0.5 ? 1 : 0));
          prev = reps;
          sessionSets.push({
            id: deterministicUuid(`set:${sessionId}:${ei}:${n}`),
            sessionId, ownerId, exerciseId: de.exerciseId,
            setNumber: n, weight: st.weight, reps,
            note: "", restSec: null, completedAt: null,
            updatedAt: end.toISOString(), deletedAt: null,
          });
        }
        if (!badDay) {
          // Autoregulated double progression: the longer an exercise stalls, the likelier it moves next time.
          if (st.reps >= hi) { st.weight += def.inc; st.reps = lo; st.stall = 0; }
          else if (rng() < [0.25, 0.6, 1][Math.min(st.stall, 2)]) { st.reps += 1; st.stall = 0; }
          else st.stall += 1;
        }
        state.set(de.exerciseId, st);
      });

      sessions.push({
        id: sessionId, ownerId, splitDayId: day.id,
        startedAt: start.toISOString(), endedAt: end.toISOString(),
        notes: "", updatedAt: end.toISOString(), deletedAt: null,
        plan: dayExercises.map((e) => e.exerciseId), skipped: [],
      });
    }
  }

  return { exercises: [...SEED_EXERCISES], splits, splitDays, splitDayExercises, sessions, sessionSets };
}
