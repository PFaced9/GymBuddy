import { PRBadge } from "@/components/shared/pr-badge";

export interface TipRow {
  name: string;
  color: string;
  value: string;
}

/** Value leads (strong); the series name follows (secondary). Rows are keyed with a short line, not a box. Text uses text tokens only. */
export function TipBox({ title, rows, pr }: { title: string; rows: readonly TipRow[]; pr?: boolean }) {
  return (
    <div className="min-w-36 rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 flex items-center justify-between gap-3 text-muted">{title}{pr && <PRBadge />}</p>
      <ul className="flex flex-col gap-0.5">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="h-0.5 w-3 rounded-full" style={{ background: r.color }} aria-hidden />
            <span className="text-sm font-semibold text-text">{r.value}</span>
            <span className="text-muted">{r.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
