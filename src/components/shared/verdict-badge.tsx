import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ExerciseVerdict } from "@/lib/domain/compare";

const META = {
  growth: { label: "Growth", Icon: ArrowUp, color: "var(--good)", text: "var(--good-text)" },
  same: { label: "Same", Icon: Equal, color: "var(--muted)", text: "var(--muted)" },
  down: { label: "Down", Icon: ArrowDown, color: "var(--serious)", text: "var(--serious-text)" },
} as const;

/** Verdict pill. A soft tint of the status colour plus its icon; the label is always a word, never colour alone. */
export function VerdictBadge({ verdict, detail, className }: { verdict: ExerciseVerdict; detail?: string; className?: string }) {
  const { label, Icon, color, text } = META[verdict];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold", className)}
      style={{
        borderColor: `color-mix(in srgb, ${color} 40%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
        color: text,
      }}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {label}
      {detail && <span className="font-medium text-text/80">{detail}</span>}
    </span>
  );
}
