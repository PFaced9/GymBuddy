"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Sparkline } from "@/components/shared/sparkline";
import { cn } from "@/lib/cn";
import { bestSet, exerciseSessions } from "@/lib/analytics";
import { useExercises, useSetFacts } from "@/lib/db/hooks";
import { fmtWeight } from "@/lib/format";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/types";

/** Library: search + muscle chips. Each row carries a sparkline and best set (phone-friendly, no chart lib). */
export function ExerciseList({ selectedId, compact = false }: { selectedId?: string; compact?: boolean }) {
  const exercises = useExercises();
  const facts = useSetFacts();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<MuscleGroup | "all">("all");

  const rows = useMemo(() => {
    if (!exercises || !facts) return null;
    const needle = q.trim().toLowerCase();
    return exercises
      .filter((e) => (group === "all" || e.muscleGroup === group) && (!needle || e.name.toLowerCase().includes(needle)))
      .map((e) => ({ e, trend: exerciseSessions(facts, e.id).map((r) => r.bestE1rm), best: bestSet(facts, e.id) }));
  }, [exercises, facts, q, group]);

  const chip = (active: boolean) =>
    cn("min-h-9 shrink-0 rounded-full border px-3 text-sm font-medium capitalize", active ? "border-accent bg-accent text-accent-fg" : "border-border text-muted hover:text-text");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <label className="relative block shrink-0">
        <span className="sr-only">Search exercises</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" className="h-11 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-base outline-none focus:border-accent-text" />
      </label>
      <div className="-mx-1 mt-3 flex shrink-0 gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by muscle group">
        <button type="button" className={chip(group === "all")} onClick={() => setGroup("all")}>All</button>
        {MUSCLE_GROUPS.map((g) => <button key={g} type="button" className={chip(group === g)} onClick={() => setGroup(g)}>{g}</button>)}
      </div>
      {!rows ? (
        <p className="py-6 text-sm text-muted" role="status">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">No exercises match.</p>
      ) : (
        <ul className="mt-3 min-h-0 flex-1 divide-y divide-border overflow-y-auto rounded-2xl border border-border bg-surface">
          {rows.map(({ e, trend, best }) => (
            <li key={e.id}>
              <Link
                href={`/exercises?id=${e.id}`}
                aria-current={selectedId === e.id ? "page" : undefined}
                className={cn("flex min-h-14 items-center justify-between gap-3 px-4 py-2", selectedId === e.id ? "bg-surface-2" : "hover:bg-surface-2")}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{e.name}</span>
                  <span className="block text-xs text-muted"><span className="capitalize">{e.muscleGroup}</span>{best ? ` · best ${fmtWeight(best.weight)}×${best.reps}` : " · no sets yet"}</span>
                </span>
                {!compact && <Sparkline values={trend.slice(-10)} label={`${e.name} trend`} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
