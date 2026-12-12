import { cn } from "@/lib/cn";

interface Props {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  className?: string;
  children?: React.ReactNode; // optional trend
}

/** label (sentence case) · value (proportional figures) · optional hint/trend. */
export function StatTile({ label, value, unit, hint, className, children }: Props) {
  return (
    <div className={cn("rounded-2xl border border-border bg-surface p-4", className)}>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="fig mt-1 flex items-baseline gap-1 text-3xl font-semibold leading-none">
        {value}
        {unit && <span className="text-sm font-medium text-muted">{unit}</span>}
      </p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );
}
