"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./dexie";
import { buildSetFacts, type SetFact } from "@/lib/analytics";
import type { Exercise, Session, Split, SplitDay, SplitDayExercise } from "@/lib/types";

export const useExercises = (): Exercise[] | undefined =>
  useLiveQuery(() => db.exercises.orderBy("name").toArray(), []);

/** Live (non-deleted) sessions, newest first. */
export const useSessions = (): Session[] | undefined =>
  useLiveQuery(async () => {
    const all = await db.sessions.toArray();
    return all.filter((s) => !s.deletedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }, []);

export const useSetFacts = (): SetFact[] | undefined =>
  useLiveQuery(async () => {
    const [sets, sessions, exercises] = await Promise.all([
      db.sessionSets.toArray(), db.sessions.toArray(), db.exercises.toArray(),
    ]);
    return buildSetFacts(sets, sessions, exercises);
  }, []);

export interface DayWithExercises extends SplitDay {
  exercises: (SplitDayExercise & { exercise: Exercise | undefined })[];
}
export interface SplitWithDays extends Split {
  days: DayWithExercises[];
}

/** All of the user's splits with days and exercises resolved, active first. */
export const useSplits = (): SplitWithDays[] | undefined =>
  useLiveQuery(async () => {
    const [splits, days, dayExs, exercises] = await Promise.all([
      db.splits.toArray(), db.splitDays.toArray(), db.splitDayExercises.toArray(), db.exercises.toArray(),
    ]);
    const ex = new Map(exercises.map((e) => [e.id, e]));
    return splits
      .map((s) => ({
        ...s,
        days: days
          .filter((d) => d.splitId === s.id)
          .sort((a, b) => a.position - b.position)
          .map((d) => ({
            ...d,
            exercises: dayExs
              .filter((x) => x.splitDayId === d.id)
              .sort((a, b) => a.position - b.position)
              .map((x) => ({ ...x, exercise: ex.get(x.exerciseId) })),
          })),
      }))
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));
  }, []);

export const useSession = (id: string): Session | null | undefined =>
  useLiveQuery(async () => (await db.sessions.get(id)) ?? null, [id]);
