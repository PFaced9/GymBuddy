"use client";
import { createColumnHelper, createSortedRowModel, rowSortingFeature, sortFn_basic, tableFeatures, useTable, type SortingState } from "@tanstack/react-table";
import { format, startOfWeek, isSameWeek, subWeeks } from "date-fns";
import { ArrowDown, ArrowUp, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { PRBadge } from "@/components/shared/pr-badge";
import { Segmented } from "@/components/shared/segmented";
import { RANGES, rangeStart, sessionSummaries, type Range } from "@/lib/analytics";
import { useExercises, useSessions, useSetFacts, useSplits } from "@/lib/db/hooks";
import { fmtDay, fmtDuration, fmtKg, fmtVolume } from "@/lib/format";
import { useIsDesktop } from "@/lib/use-media";
import { useNow } from "@/lib/use-now";

interface Row {
  id: string;
  startedAt: string;
  day: string;
  exercises: number;
  sets: number;
  volume: number;
  minutes: number;
  prs: number;
  exerciseIds: ReadonlySet<string>;
  endedAt: string | null;
}

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns: { basic: sortFn_basic } });
const col = createColumnHelper<typeof features, Row>();
const RIGHT_ALIGNED = new Set(["exercises", "sets", "volume", "minutes", "prs"]);
const EMPTY_ROWS: Row[] = [];
const columns = col.columns([
  col.accessor("startedAt", { header: "Date", sortFn: "basic", cell: ({ row }) => <Link href={`/history?id=${row.original.id}`} className="font-medium hover:underline">{fmtDay(row.original.startedAt)}</Link> }),
  col.accessor("day", { header: "Day", sortFn: "basic" }),
  col.accessor("exercises", { header: "Exercises", sortFn: "basic" }),
  col.accessor("sets", { header: "Sets", sortFn: "basic" }),
  col.accessor("volume", { header: "Volume", sortFn: "basic", cell: ({ row }) => fmtKg(row.original.volume) }),
  col.accessor("minutes", { header: "Duration", sortFn: "basic", cell: ({ row }) => fmtDuration(row.original.startedAt, row.original.endedAt) }),
  col.accessor("prs", { header: "PRs", sortFn: "basic", cell: ({ row }) => (row.original.prs ? <PRBadge label={String(row.original.prs)} /> : <span className="text-muted">—</span>) }),
]);

const csvCell = (v: string | number): string => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function weekLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (isSameWeek(d, now, { weekStartsOn: 1 })) return "This week";
  if (isSameWeek(d, subWeeks(now, 1), { weekStartsOn: 1 })) return "Last week";
  return `Week of ${format(startOfWeek(d, { weekStartsOn: 1 }), "d MMM")}`;
}

export function HistoryView() {
  const desktop = useIsDesktop();
  const sessions = useSessions();
  const facts = useSetFacts();
  const splits = useSplits();
  const exercises = useExercises();
  const [range, setRange] = useState<Range>("all");
  const [day, setDay] = useState("all");
  const [exerciseId, setExerciseId] = useState("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "startedAt", desc: true }]);
  const now = useNow();

  const all = useMemo<Row[] | null>(() => {
    if (!sessions || !facts || !splits) return null;
    const dayName = new Map(splits.flatMap((s) => s.days.map((d) => [d.id, d.name] as const)));
    const sum = sessionSummaries(facts);
    const exIds = new Map<string, Set<string>>();
    for (const f of facts) exIds.set(f.sessionId, (exIds.get(f.sessionId) ?? new Set()).add(f.exerciseId));
    return sessions.map((s) => {
      const x = sum.get(s.id);
      return {
        id: s.id, startedAt: s.startedAt, endedAt: s.endedAt,
        day: (s.splitDayId && dayName.get(s.splitDayId)) || "Workout",
        exercises: x?.exercises ?? 0, sets: x?.sets ?? 0, volume: x?.volume ?? 0, prs: x?.prs ?? 0,
        minutes: s.endedAt ? Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60_000) : 0,
        exerciseIds: exIds.get(s.id) ?? new Set<string>(),
      };
    });
  }, [sessions, facts, splits]);

  const filtered = useMemo(() => {
    if (!all || !now) return null;
    const from = rangeStart(range, now);
    return all.filter((r) => (day === "all" || r.day === day) && (exerciseId === "all" || r.exerciseIds.has(exerciseId)) && (!from || new Date(r.startedAt) >= from));
  }, [all, range, day, exerciseId, now]);

  const table = useTable({ features, columns, data: filtered ?? EMPTY_ROWS, state: { sorting }, onSortingChange: setSorting });

  if (desktop === null || !now || !filtered || !facts || !exercises || !splits) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;

  const exportCsv = () => {
    const ids = new Set(filtered.map((r) => r.id));
    const byId = new Map(filtered.map((r) => [r.id, r]));
    const ex = new Map(exercises.map((e) => [e.id, e]));
    const lines = [["Date", "Split day", "Exercise", "Muscle group", "Set", "Weight (kg)", "Reps"].join(",")];
    for (const f of [...facts].filter((x) => ids.has(x.sessionId)).sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.exerciseId.localeCompare(b.exerciseId) || a.setNumber - b.setNumber)) {
      lines.push([format(new Date(f.startedAt), "yyyy-MM-dd"), byId.get(f.sessionId)?.day ?? "", ex.get(f.exerciseId)?.name ?? "", f.muscleGroup, f.setNumber, f.weight, f.reps].map(csvCell).join(","));
    }
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `gymbuddy-history-${format(now, "yyyy-MM-dd")}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  if (all?.length === 0) {
    return <div className="p-6"><EmptyState icon="history" title="No workouts yet" body="Finished sessions appear here." action={{ label: "Start a workout", href: "/" }} /></div>;
  }

  if (!desktop) {
    const groups = new Map<string, Row[]>();
    for (const r of [...filtered].sort((a, b) => b.startedAt.localeCompare(a.startedAt))) groups.set(weekLabel(r.startedAt, now), [...(groups.get(weekLabel(r.startedAt, now)) ?? []), r]);
    return (
      <div className="mx-auto w-full max-w-md p-4">
        <h1 className="mb-3 text-2xl font-semibold">History</h1>
        {[...groups.entries()].map(([label, rows]) => (
          <section key={label} className="mb-4" aria-label={label}>
            <h2 className="mb-2 text-sm font-semibold text-muted">{label}</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/history?id=${r.id}`} className="flex min-h-14 items-center justify-between px-4 py-2">
                    <span>
                      <span className="flex items-center gap-2 font-medium">{r.day}{r.prs > 0 && <PRBadge label={String(r.prs)} />}</span>
                      <span className="text-xs text-muted">{fmtDay(r.startedAt)} · {r.sets} sets · {fmtVolume(r.volume)} · {fmtDuration(r.startedAt, r.endedAt)}</span>
                    </span>
                    <ChevronRight className="size-4 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  const dayOptions = [...new Set((all ?? []).map((r) => r.day))].sort();
  const exerciseOptions = exercises.filter((e) => (all ?? []).some((r) => r.exerciseIds.has(e.id)));
  const sel = "min-h-10 rounded-xl border border-border bg-surface px-3 text-sm";
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">History</h1>
          <p className="text-sm text-muted">{filtered.length} of {all?.length} sessions</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="f-day">Split day</label>
          <select id="f-day" className={sel} value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="all">All days</option>
            {dayOptions.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <label className="sr-only" htmlFor="f-ex">Exercise</label>
          <select id="f-ex" className={sel} value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
            <option value="all">All exercises</option>
            {exerciseOptions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
          <button type="button" onClick={exportCsv} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium hover:bg-surface-2"><Download className="size-4" aria-hidden /> Export CSV</button>
        </div>
      </header>
      {filtered.length === 0 ? (
        <EmptyState icon="history" title="No sessions match these filters" action={{ label: "Clear filters", onClick: () => { setDay("all"); setExerciseId("all"); setRange("all"); } }} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs text-muted">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => {
                    const dir = h.column.getIsSorted();
                    const right = RIGHT_ALIGNED.has(h.column.id);
                    return (
                      <th key={h.id} aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"} className={`px-4 py-3 font-medium ${right ? "text-right" : ""}`}>
                        <button type="button" onClick={h.column.getToggleSortingHandler()} className={`inline-flex min-h-8 items-center gap-1 hover:text-text ${right ? "flex-row-reverse" : ""}`}>
                          {h.isPlaceholder ? null : <table.FlexRender header={h} />}
                          {dir === "asc" && <ArrowUp className="size-3.5" aria-hidden />}
                          {dir === "desc" && <ArrowDown className="size-3.5" aria-hidden />}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border">
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-2">
                  {row.getAllCells().map((c) => (
                    <td key={c.id} className={`px-4 py-2.5 ${RIGHT_ALIGNED.has(c.column.id) ? "text-right" : ""}`}><table.FlexRender cell={c} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
