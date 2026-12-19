import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ExerciseVerdict } from "@/lib/domain/compare";

const META = {
  growth: { label: "Growth", Icon: ArrowUp, color: "var(--good)" },
  same: { label: "Same", Icon: Equal, color: "var(--muted)" },
  down: { label: "Down", Icon: ArrowDown, color: "var(--serious)" },
} as const;

/** Verdict pill. The status colour only tints the icon and border; the label text carries the meaning and the contrast. */
export function VerdictBadge({ verdict, detail, className }: { verdict: ExerciseVerdict; detail?: string; className?: string }) {
  const { label, Icon, color } = META[verdict];
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold text-text", className)}
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }}
    >
      <Icon className="size-3.5 shrink-0" style={{ color }} aria-hidden />
      {label}
      {detail && <span className="font-medium text-muted">{detail}</span>}
    </span>
  );
}
