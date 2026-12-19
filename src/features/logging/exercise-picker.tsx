"use client";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from "@/lib/types";

interface Props {
  exercises: readonly Exercise[];
  exclude: ReadonlySet<string>;
  onPick: (id: string) => void;
  /** When given, searching for a name that doesn't exist offers to create it. */
  onCreate?: (name: string, group: MuscleGroup) => void;
}

export function ExercisePicker({ exercises, exclude, onPick, onCreate }: Props) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<MuscleGroup | "all">("all");
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return exercises.filter((e) => (group === "all" || e.muscleGroup === group) && (!needle || e.name.toLowerCase().includes(needle)));
  }, [exercises, q, group]);
  const typed = q.trim();
  const canCreate = !!onCreate && typed.length > 0 && !exercises.some((e) => e.name.toLowerCase() === typed.toLowerCase());
  const chip = (active: boolean) =>
    cn("min-h-9 shrink-0 rounded-full border px-3 text-sm font-medium capitalize", active ? "border-accent bg-accent text-accent-fg" : "border-transparent bg-surface-2 text-muted");

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Search exercises</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search exercises"
          className="h-11 w-full rounded-xl border border-border bg-bg pl-9 pr-3 text-base outline-none focus:border-accent-text"
        />
      </label>
      <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Filter by muscle group">
        <button type="button" className={chip(group === "all")} onClick={() => setGroup("all")}>All</button>
        {MUSCLE_GROUPS.map((g) => (
          <button key={g} type="button" className={chip(group === g)} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
      {canCreate && (
        <div className="mt-3 rounded-xl border border-dashed border-border p-3" role="group" aria-label={`Create ${typed}`}>
          <p className="text-sm font-medium">Create “{typed}”</p>
          <p className="text-xs text-muted">Tap its muscle group to add it to your library.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MUSCLE_GROUPS.map((g) => (
              <button key={g} type="button" className={chip(false)} onClick={() => onCreate(typed, g)}>{g}</button>
            ))}
          </div>
        </div>
      )}
      <ul className="mt-3 divide-y divide-border">
        {list.map((e) => {
          const added = exclude.has(e.id);
          return (
            <li key={e.id}>
              <button type="button" disabled={added} onClick={() => onPick(e.id)} className="flex min-h-12 w-full items-center justify-between py-2 text-left disabled:opacity-40">
                <span className="font-medium">{e.name}</span>
                <span className="text-xs capitalize text-muted">{added ? "Added" : e.muscleGroup}</span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && !canCreate && <li className="py-6 text-center text-sm text-muted">No exercises match “{q}”.</li>}
      </ul>
    </div>
  );
}
