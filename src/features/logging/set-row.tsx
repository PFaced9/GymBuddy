"use client";
import { ArrowDown, ArrowUp, Check, Equal, MessageSquarePlus, MessageSquareText, Timer, Trophy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { compareSet, type SetComparison, type SetRef } from "@/lib/domain/compare";
import type { PrType } from "@/lib/domain/pr";
import { fmtClock, fmtWeight } from "@/lib/format";
import { LIMITS } from "@/lib/types";
import { NumberField } from "./number-field";

export interface RowState {
  id: string;
  weight: number;
  reps: number;
  done: boolean;
  note: string;
  restSec: number | null;
  completedAt: string | null;
}

interface Props {
  index: number;
  row: RowState;
  /** Same set number last time (or the last set you did), null on first-ever. */
  last: (SetRef & { note?: string }) | null;
  pr: PrType | null;
  onWeight: (n: number) => void;
  onReps: (n: number) => void;
  onNote: (text: string) => void;
  onToggle: () => void;
}

const sign = (n: number) => (n > 0 ? "+" : "−");

/** "+2.5 kg · +1 rep", "−1 rep", or "Same as last". Sign and arrow carry the meaning, colour only reinforces it. */
export function describeDelta(c: SetComparison): string {
  const parts: string[] = [];
  if (c.weightDelta !== 0) parts.push(`${sign(c.weightDelta)}${fmtWeight(Math.abs(c.weightDelta))} kg`);
  if (c.repsDelta !== 0) parts.push(`${sign(c.repsDelta)}${Math.abs(c.repsDelta)} ${Math.abs(c.repsDelta) === 1 ? "rep" : "reps"}`);
  return parts.length ? parts.join(" · ") : "Same as last";
}

const VERDICT = {
  up: { Icon: ArrowUp, cls: "text-accent-text" },
  same: { Icon: Equal, cls: "text-muted" },
  down: { Icon: ArrowDown, cls: "text-[var(--serious)]" },
} as const;

/** One set: [#] [- weight +] [- reps +] [check], then a line with last time, the delta, PR, rest taken and a note. */
export function SetRow({ index, row, last, pr, onWeight, onReps, onNote, onToggle }: Props) {
  const [noteOpen, setNoteOpen] = useState(false);
  const cmp = compareSet(row, last);
  const showDelta = cmp && (row.done || cmp.verdict !== "same");
  const V = cmp ? VERDICT[cmp.verdict] : null;
  const hasNote = row.note.trim().length > 0;

  return (
    <li className={cn("rounded-xl px-1 py-1", row.done && "bg-accent/10")}>
      <div className="flex items-center gap-1.5">
        <span className="grid w-4 shrink-0 place-items-center text-xs font-medium text-muted" aria-label={`Set ${index + 1}${pr ? ", personal record" : ""}`}>
          {pr ? <Trophy className="size-4 text-accent-text" aria-hidden /> : index + 1}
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
      </div>

      <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-0.5 pl-5 pr-1 text-xs text-muted">
        <span>{last ? <>Last <span className="font-medium text-text">{fmtWeight(last.weight)}×{last.reps}</span></> : "No history"}</span>
        {showDelta && cmp && V && (
          <span className={cn("inline-flex items-center gap-1 font-semibold", V.cls)}>
            <V.Icon className="size-3.5" aria-hidden /> {describeDelta(cmp)}
          </span>
        )}
        {row.done && pr && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 font-bold text-accent-fg">
            <Trophy className="size-3" aria-hidden /> {pr === "e1rm" ? "e1RM PR" : "Weight PR"}
          </span>
        )}
        {row.done && row.restSec !== null && (
          <span className="inline-flex items-center gap-1" title="Rest before this set">
            <Timer className="size-3.5" aria-hidden /> <span className="sr-only">Rested </span>{fmtClock(row.restSec)}
          </span>
        )}
        <button
          type="button"
          onClick={() => setNoteOpen((o) => !o)}
          aria-expanded={noteOpen}
          aria-label={hasNote ? `Edit note for set ${index + 1}` : `Add note to set ${index + 1}`}
          className={cn("ml-auto inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-medium", hasNote ? "text-accent-text" : "text-muted")}
        >
          {hasNote ? <MessageSquareText className="size-4" aria-hidden /> : <MessageSquarePlus className="size-4" aria-hidden />}
          {hasNote ? "Note" : "Add note"}
        </button>
      </div>

      {noteOpen && (
        <div className="pb-1 pl-5 pr-1">
          {last?.note && <p className="pb-1 text-xs text-muted">Last time: “{last.note}”</p>}
          <input
            type="text"
            value={row.note}
            maxLength={LIMITS.noteMax}
            onChange={(e) => onNote(e.target.value)}
            placeholder="e.g. felt easy, left shoulder pinch"
            aria-label={`Note for set ${index + 1}`}
            enterKeyHint="done"
            onKeyDown={(e) => e.key === "Enter" && setNoteOpen(false)}
            className="h-11 w-full rounded-xl border border-border bg-bg px-3 text-base outline-none focus:border-accent-text"
          />
        </div>
      )}
    </li>
  );
}
