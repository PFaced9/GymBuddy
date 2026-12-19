"use client";
import { Minus, Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { PRBadge } from "@/components/shared/pr-badge";
import { Sparkline } from "@/components/shared/sparkline";
import { removeSet, setSetNote, upsertSet } from "@/lib/db/actions";
import { newId } from "@/lib/id";
import { compareExercise, referenceSet } from "@/lib/domain/compare";
import type { PrType } from "@/lib/domain/pr";
import { restTakenSec } from "@/lib/domain/rest";
import { fmtDay, fmtWeight } from "@/lib/format";
import { primeRestAlert } from "@/lib/rest-alert";
import { LIMITS, type Exercise, type SessionSet } from "@/lib/types";
import { cn } from "@/lib/cn";
import { GrowthStrip } from "./growth-strip";
import { SetRow, type RowState } from "./set-row";

export interface CardContext {
  last: { startedAt: string; sets: { weight: number; reps: number; note: string }[] } | null;
  trend: number[]; // total weight x reps per session, oldest -> newest
  best: { weight: number; reps: number } | null;
  prTypes: ReadonlyMap<string, PrType>; // set id -> kind of PR (over the whole history, including this session)
  targetSets: number;
  targetReps: number;
}

interface Props {
  sessionId: string;
  exercise: Exercise;
  ctx: CardContext;
  persisted: readonly SessionSet[]; // this session's live sets for this exercise
  skipped: boolean;
  onSkip: () => void;
  onUnskip: () => void;
}

const blankRow = (weight: number, reps: number): RowState => ({
  id: newId(), weight, reps, done: false, note: "", restSec: null, completedAt: null,
});

/** Pre-fill: set n copies set n of last session; extra sets copy the row above. */
function initRows(persisted: readonly SessionSet[], ctx: CardContext): RowState[] {
  const done: RowState[] = [...persisted]
    .sort((a, b) => a.setNumber - b.setNumber)
    .map((s) => ({ id: s.id, weight: s.weight, reps: s.reps, done: true, note: s.note ?? "", restSec: s.restSec ?? null, completedAt: s.completedAt ?? null }));
  const total = Math.max(done.length, ctx.last?.sets.length ?? ctx.targetSets);
  const rows = [...done];
  for (let i = done.length; i < total; i++) {
    const src = ctx.last?.sets[i] ?? rows[i - 1] ?? ctx.last?.sets.at(-1);
    rows.push(blankRow(src?.weight ?? 0, src?.reps ?? ctx.targetReps));
  }
  return rows;
}

export function ExerciseCard({ sessionId, exercise, ctx, persisted, skipped, onSkip, onUnskip }: Props) {
  // Row state is the source of truth while logging; Dexie writes are side effects of taps.
  const [rows, setRows] = useState<RowState[]>(() => initRows(persisted, ctx));
  const [error, setError] = useState<string | null>(null);
  const doneCount = rows.filter((r) => r.done).length;
  const hasPr = persisted.some((s) => ctx.prTypes.has(s.id));
  // Only ticked sets count toward the verdict; it recomputes on every tick/untick, so it can never get stuck.
  const cmp = compareExercise(rows.filter((r) => r.done), ctx.last?.sets ?? null);

  const persist = (row: RowState, i: number) =>
    upsertSet({
      id: row.id, sessionId, exerciseId: exercise.id, setNumber: i + 1, weight: row.weight, reps: row.reps,
      note: row.note, restSec: row.restSec, completedAt: row.completedAt,
    })
      .then(() => setError(null))
      .catch(() => setError("Couldn't save that set — check the weight and reps."));

  const patch = (i: number, p: Partial<RowState>) => {
    const next = rows.map((r, j) => (j === i ? { ...r, ...p } : r));
    setRows(next);
    if (next[i].done) void persist(next[i], i);
  };
  const patchNote = (i: number, note: string) => {
    const row = rows[i];
    setRows(rows.map((r, j) => (j === i ? { ...r, note } : r)));
    if (row.done) void setSetNote(row.id, note).catch(() => setError("Couldn't save that note."));
  };
  const toggle = (i: number) => {
    const row = rows[i];
    if (row.done) {
      setRows(rows.map((r, j) => (j === i ? { ...r, done: false, restSec: null, completedAt: null } : r)));
      void removeSet(row.id);
    } else {
      primeRestAlert(); // a tap is the only moment the browser lets us unlock the beep
      const now = new Date().toISOString();
      // Rest = time since the previous completed set of THIS exercise (switching exercise isn't rest).
      const prev = rows.filter((r, j) => j !== i && r.done && r.completedAt).map((r) => r.completedAt as string).sort().at(-1) ?? null;
      const next: RowState = { ...row, done: true, completedAt: now, restSec: restTakenSec(prev, now) };
      setRows(rows.map((r, j) => (j === i ? next : r)));
      void persist(next, i);
    }
  };
  const addSet = () => {
    const src = rows.at(-1);
    setRows([...rows, blankRow(src?.weight ?? 0, src?.reps ?? ctx.targetReps)]);
  };
  const removeLast = () => {
    const last = rows.at(-1);
    if (!last || rows.length <= 1) return;
    if (last.done) void removeSet(last.id);
    setRows(rows.slice(0, -1));
  };

  if (skipped) {
    return (
      <section className="flex items-center justify-between rounded-2xl border border-dashed border-border px-4 py-3" aria-label={`${exercise.name}, skipped`}>
        <span className="text-sm text-muted line-through">{exercise.name}</span>
        <button type="button" onClick={onUnskip} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-accent-text">
          <Undo2 className="size-4" aria-hidden /> Undo skip
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-2" aria-label={exercise.name}>
      <header className="px-2 pb-1 pt-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold">
              <span className="truncate">{exercise.name}</span>
              {hasPr && <PRBadge />}
            </h3>
            <p className="text-xs capitalize text-muted">{exercise.muscleGroup}</p>
          </div>
          {doneCount === 0 && (
            <button type="button" onClick={onSkip} className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-medium text-muted hover:text-text">
              Skip
            </button>
          )}
        </div>
        {ctx.last && (
          <>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-muted">Last · {fmtDay(ctx.last.startedAt)}</p>
              <Sparkline values={ctx.trend.slice(-10)} label={`${exercise.name} total weight times reps trend`} />
            </div>
            <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Last session sets">
              {ctx.last.sets.map((s, i) => (
                <li key={i} className={cn("rounded-lg bg-surface-2 px-2 py-1 text-sm font-medium", i >= rows.length && "opacity-40")}>
                  {fmtWeight(s.weight)}×{s.reps}
                </li>
              ))}
            </ul>
          </>
        )}
        {ctx.best && (
          <p className="mt-0.5 text-xs text-muted">Best set {fmtWeight(ctx.best.weight)}×{ctx.best.reps}</p>
        )}
      </header>

      <GrowthStrip cmp={cmp} />

      <ul className="mt-2 flex flex-col gap-1">
        {rows.map((row, i) => (
          <SetRow
            key={row.id}
            index={i}
            row={row}
            last={referenceSet(ctx.last?.sets ?? [], i)}
            pr={row.done ? (ctx.prTypes.get(row.id) ?? null) : null}
            onWeight={(weight) => patch(i, { weight })}
            onReps={(reps) => patch(i, { reps })}
            onNote={(text) => patchNote(i, text)}
            onToggle={() => toggle(i)}
          />
        ))}
      </ul>
      {error && <p role="alert" className="px-2 pt-1 text-sm text-danger">{error}</p>}

      <div className="mt-1 flex gap-2">
        <button type="button" onClick={addSet} disabled={rows.length >= LIMITS.setsMax} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-accent-text active:bg-surface-2">
          <Plus className="size-4" aria-hidden /> Add set
        </button>
        <button type="button" onClick={removeLast} disabled={rows.length <= 1} aria-label="Remove last set" className="grid size-11 place-items-center rounded-xl text-muted active:bg-surface-2 disabled:opacity-30">
          <Minus className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
