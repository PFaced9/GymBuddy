import { cn } from "@/lib/cn";
import { figureSize } from "@/lib/figure-size";

interface Props {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  className?: string;
  children?: React.ReactNode; // optional trend
}

/** label (sentence case) · value (proportional figures, sized to fit) · optional hint/trend. The unit wraps below rather than overflowing. */
export function StatTile({ label, value, unit, hint, className, children }: Props) {
  return (
    <div className={cn("card min-w-0 p-4", className)}>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1">
        <span className={cn("fig whitespace-nowrap font-semibold leading-none", figureSize(value, "wide"))}>{value}</span>
        {unit && <span className="text-sm font-medium text-muted">{unit}</span>}
      </p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );
}
