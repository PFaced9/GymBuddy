import { cn } from "@/lib/cn";
import { figureSize } from "@/lib/figure-size";

interface Item {
  label: string;
  value: string;
  /** Shown in the caption, never beside the figure, so a long number can't be pushed out of its cell. */
  unit?: string;
  hint?: string;
}

/** Up to three headline numbers in one card, separated by hairlines. Phone-first; the figure shrinks to fit. */
export function StatStrip({ items, className, label }: { items: readonly Item[]; className?: string; label?: string }) {
  return (
    <dl aria-label={label} className={cn("card grid divide-x divide-border", items.length === 2 ? "grid-cols-2" : "grid-cols-3", className)}>
      {items.map((i) => {
        const caption = [i.unit, i.hint].filter(Boolean).join(" · ");
        return (
          <div key={i.label} className="min-w-0 px-3 py-3.5">
            <dt className="text-xs font-medium text-muted">{i.label}</dt>
            <dd className={cn("fig mt-1.5 whitespace-nowrap font-semibold leading-none", figureSize(i.value, "narrow"))}>{i.value}</dd>
            {caption && <dd className="mt-1.5 truncate text-xs text-muted">{caption}</dd>}
          </div>
        );
      })}
    </dl>
  );
}
