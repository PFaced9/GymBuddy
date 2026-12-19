"use client";
import { ArrowDown, ArrowUp, Minus, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/shared/sheet";
import { ExercisePicker } from "@/features/logging/exercise-picker";
import {
  addDay, addDayExercise, createExercise, deleteSplit, moveDay, moveDayExercise, removeDay,
  removeDayExercise, renameDay, setDayExerciseTargets, updateSplit,
} from "@/lib/db/actions";
import { useExercises, type SplitWithDays } from "@/lib/db/hooks";
import { LIMITS } from "@/lib/types";

const iconBtn = "grid size-10 shrink-0 place-items-center rounded-xl text-muted hover:text-text active:bg-surface-2 disabled:opacity-30";

/** Commits on blur/Enter (not per keystroke); an empty or rejected name snaps back to the saved one. */
function NameInput({ value, label, onCommit, className }: { value: string; label: string; onCommit: (v: string) => Promise<void>; className?: string }) {
  const [text, setText] = useState(value);
  return (
    <input
      aria-label={label}
      value={text}
      maxLength={LIMITS.nameMax}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const t = text.trim();
        if (!t) setText(value);
        else if (t !== value) void onCommit(t).catch(() => setText(value));
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={className ?? "h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-base font-semibold outline-none focus:border-accent-text"}
    />
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="inline-flex items-center justify-between gap-0.5" role="group" aria-label={label}>
      <button type="button" className={iconBtn} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus className="size-4" aria-hidden /></button>
      <span className="min-w-12 text-center text-sm"><span className="font-semibold">{value}</span> <span className="text-muted">{label.toLowerCase()}</span></span>
      <button type="button" className={iconBtn} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus className="size-4" aria-hidden /></button>
    </div>
  );
}

export function SplitEditor({ split, onDone }: { split: SplitWithDays; onDone: () => void }) {
  const exercises = useExercises();
  const [pickDay, setPickDay] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newDay, setNewDay] = useState("");
  const day = split.days.find((d) => d.id === pickDay);

  const submitDay = () => {
    const name = newDay.trim();
    if (!name) return;
    void addDay(split.id, name).then(() => setNewDay(""));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <NameInput key={split.name} value={split.name} label="Split name" onCommit={(name) => updateSplit(split.id, { name })} />
        <Stepper label="Days/wk" value={split.targetDaysPerWeek} min={1} max={7} onChange={(n) => void updateSplit(split.id, { targetDaysPerWeek: n })} />
      </div>

      {split.days.map((d, di) => (
        <section key={d.id} className="rounded-xl bg-surface-2 p-3" aria-label={`Day ${di + 1}: ${d.name}`}>
          <div className="flex items-center gap-1">
            <NameInput key={d.name} value={d.name} label={`Day ${di + 1} name`} onCommit={(name) => renameDay(d.id, name)} className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-base font-semibold outline-none focus:border-accent-text" />
            <button type="button" className={iconBtn} aria-label={`Move ${d.name} up`} disabled={di === 0} onClick={() => void moveDay(d.id, -1)}><ArrowUp className="size-4" aria-hidden /></button>
            <button type="button" className={iconBtn} aria-label={`Move ${d.name} down`} disabled={di === split.days.length - 1} onClick={() => void moveDay(d.id, 1)}><ArrowDown className="size-4" aria-hidden /></button>
            <button type="button" className={iconBtn} aria-label={`Remove day ${d.name}`} onClick={() => void removeDay(d.id)}><X className="size-4" aria-hidden /></button>
          </div>

          <ol className="mt-2 flex flex-col gap-2">
            {d.exercises.map((x, xi) => (
              <li key={x.id} className="rounded-xl bg-surface px-3 py-2">
                <div className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 truncate font-medium">{x.exercise?.name ?? "Unknown exercise"}</span>
                  <button type="button" className={iconBtn} aria-label={`Move ${x.exercise?.name} up`} disabled={xi === 0} onClick={() => void moveDayExercise(x.id, -1)}><ArrowUp className="size-4" aria-hidden /></button>
                  <button type="button" className={iconBtn} aria-label={`Move ${x.exercise?.name} down`} disabled={xi === d.exercises.length - 1} onClick={() => void moveDayExercise(x.id, 1)}><ArrowDown className="size-4" aria-hidden /></button>
                  <button type="button" className={iconBtn} aria-label={`Remove ${x.exercise?.name} from ${d.name}`} onClick={() => void removeDayExercise(x.id)}><X className="size-4" aria-hidden /></button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <Stepper label="Sets" value={x.targetSets} min={1} max={LIMITS.setsMax} onChange={(n) => void setDayExerciseTargets(x.id, n, x.targetReps)} />
                  <Stepper label="Reps" value={x.targetReps} min={1} max={LIMITS.repsMax} onChange={(n) => void setDayExerciseTargets(x.id, x.targetSets, n)} />
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setPickDay(d.id)} className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border text-sm font-medium text-accent-text">
            <Plus className="size-4" aria-hidden /> Add exercise to {d.name}
          </button>
        </section>
      ))}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submitDay(); }}>
        <input
          value={newDay}
          onChange={(e) => setNewDay(e.target.value)}
          maxLength={LIMITS.nameMax}
          placeholder={split.days.length === 0 ? "First day, e.g. Push" : "Add a day, e.g. Legs"}
          aria-label="New day name"
          className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-base outline-none focus:border-accent-text"
        />
        <button type="submit" disabled={!newDay.trim()} className="min-h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg disabled:opacity-40">Add day</button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        {!confirmDelete ? (
          <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-danger"><Trash2 className="size-4" aria-hidden /> Delete split</button>
        ) : (
          <div role="alertdialog" aria-label="Confirm delete split" className="flex flex-1 flex-wrap items-center gap-2">
            <p className="w-full text-sm">Delete “{split.name}”? Workouts you already logged stay in your history.</p>
            <button type="button" onClick={() => void deleteSplit(split.id)} className="min-h-11 rounded-xl bg-danger/15 px-4 text-sm font-semibold text-danger">Delete</button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 rounded-xl bg-surface-2 active:bg-border px-4 text-sm font-medium">Cancel</button>
          </div>
        )}
        {!confirmDelete && <button type="button" onClick={onDone} className="min-h-11 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg">Done</button>}
      </div>

      <Sheet open={!!day} onClose={() => setPickDay(null)} title={day ? `Add to ${day.name}` : "Add exercise"}>
        {day && exercises && (
          <ExercisePicker
            exercises={exercises}
            exclude={new Set(day.exercises.map((x) => x.exerciseId))}
            onPick={(id) => { void addDayExercise(day.id, id); setPickDay(null); }}
            onCreate={(name, group) => { void createExercise(name, group).then((id) => addDayExercise(day.id, id)); setPickDay(null); }}
          />
        )}
      </Sheet>
    </div>
  );
}
