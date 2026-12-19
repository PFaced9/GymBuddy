"use client";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { fmtWeight } from "@/lib/format";

interface Props {
  value: number;
  onChange: (n: number) => void;
  step: number;
  min: number;
  max: number;
  /** weight allows one decimal (62.5); reps are whole numbers */
  decimal?: boolean;
  label: string;
  inputClassName?: string;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** [-] value [+] with a numeric keypad on tap. Out-of-range input is ignored, never stored. */
export function NumberField({ value, onChange, step, min, max, decimal = false, label, inputClassName }: Props) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState("");
  const shown = focused ? text : fmtWeight(value);
  const bump = (dir: 1 | -1) => onChange(Math.min(max, Math.max(min, round(value + dir * step))));
  const btn =
    "grid size-10 min-[380px]:size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-text active:bg-border disabled:opacity-30";

  return (
    <div className="flex min-w-0 items-center">
      <button type="button" aria-label={`Decrease ${label}`} className={btn} disabled={value <= min} onClick={() => bump(-1)}>
        <Minus className="size-4" aria-hidden />
      </button>
      <input
        type="text"
        inputMode={decimal ? "decimal" : "numeric"}
        enterKeyHint="done"
        aria-label={label}
        value={shown}
        onFocus={(e) => { setText(fmtWeight(value)); setFocused(true); e.currentTarget.select(); }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const raw = e.target.value.replace(",", ".");
          if (!(decimal ? /^\d{0,4}\.?\d{0,2}$/ : /^\d{0,3}$/).test(raw)) return;
          setText(raw);
          const n = Number(raw);
          if (raw !== "" && raw !== "." && n >= min && n <= max) onChange(n);
        }}
        className={cn("h-11 min-w-0 flex-1 rounded-lg bg-transparent text-center text-2xl font-semibold tracking-tight outline-none focus:bg-surface-2", inputClassName)}
      />
      <button type="button" aria-label={`Increase ${label}`} className={btn} disabled={value >= max} onClick={() => bump(1)}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
