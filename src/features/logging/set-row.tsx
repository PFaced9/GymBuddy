"use client";
import { Check, Trophy } from "lucide-react";
import { cn } from "@/lib/cn";
import { LIMITS } from "@/lib/types";
import { NumberField } from "./number-field";

export interface RowState {
  id: string;
  weight: number;
  reps: number;
  done: boolean;
}

interface Props {
  index: number;
  row: RowState;
  isPr: boolean;
  onWeight: (n: number) => void;
  onReps: (n: number) => void;
  onToggle: () => void;
}

/** One set: [#] [- weight +] [- reps +] [check]. The check is the single tap that logs it. */
export function SetRow({ index, row, isPr, onWeight, onReps, onToggle }: Props) {
  return (
    <li className={cn("flex items-center gap-1.5 rounded-xl px-1 py-1", row.done && "bg-accent/10")}>
      <span className="grid w-4 shrink-0 place-items-center text-xs font-medium text-muted" aria-label={`Set ${index + 1}${isPr ? ", personal record" : ""}`}>
        {isPr ? <Trophy className="size-4 text-accent-text" aria-hidden /> : index + 1}
      </span>
      <div className="min-w-0 flex-[1.25]">
        <NumberField label={`Set ${index + 1} weight in kilograms`} value={row.weight} step={2.5} min={0} max={LIMITS.weightMax} decimal onChange={onWeight} />
      </div>
      <div className="min-w-0 flex-1">
        <NumberField label={`Set ${index + 1} reps`} value={row.reps} step={1} min={1} max={LIMITS.repsMax} onChange={onReps} />
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={row.done}
        aria-label={row.done ? `Undo set ${index + 1}` : `Complete set ${index + 1}`}
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-full border-2 transition-colors",
          row.done ? "border-accent bg-accent text-accent-fg" : "border-border text-transparent active:bg-surface-2",
        )}
      >
        <Check className="size-6" strokeWidth={3} aria-hidden />
      </button>
    </li>
  );
}
