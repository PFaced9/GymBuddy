"use client";
import { cn } from "@/lib/cn";

interface Props<T extends string> {
  value: T;
  onChange: (v: T) => void;
  options: readonly { key: T; label: string }[];
  label: string;
  className?: string;
}

export function Segmented<T extends string>({ value, onChange, options, label, className }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-xl border border-border bg-surface p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "min-h-9 min-w-11 rounded-[10px] px-3 text-sm font-medium transition-colors",
            value === o.key ? "bg-accent text-accent-fg" : "text-muted hover:text-text",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
