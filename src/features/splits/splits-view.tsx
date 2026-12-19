"use client";
import { Check, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { createSplit, createSplitFromTemplate, setActiveSplit } from "@/lib/db/actions";
import { useSplits } from "@/lib/db/hooks";
import { STARTER_SPLITS } from "@/lib/seed/splits";
import { LIMITS } from "@/lib/types";
import { SplitEditor } from "./split-editor";

function NewSplit({ first, onCreated }: { first: boolean; onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const run = (p: Promise<string>) => { setBusy(true); void p.then(onCreated).finally(() => setBusy(false)); };
  return (
    <section className="rounded-2xl border border-border bg-surface p-5" aria-label="Create a split">
      <h2 className="text-lg font-semibold">{first ? "Set up your split" : "New split"}</h2>
      <p className="mt-0.5 text-sm text-muted">Start from a template and tweak it, or build your own from scratch.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {STARTER_SPLITS.map((t) => (
          <button key={t.key} type="button" disabled={busy} onClick={() => run(createSplitFromTemplate(t.key))} className="min-h-14 rounded-xl border border-border px-4 text-left hover:bg-surface-2 disabled:opacity-50">
            <span className="block font-semibold">{t.name}</span>
            <span className="text-xs text-muted">{t.days.map((d) => d.name).join(" · ")}</span>
          </button>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) run(createSplit(name)); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.nameMax} placeholder="…or name your own split" aria-label="New split name" className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-base outline-none focus:border-accent-text" />
        <button type="submit" disabled={busy || !name.trim()} className="min-h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg disabled:opacity-40">Create</button>
      </form>
    </section>
  );
}

/** Build and edit your training splits. The active split drives “Next up” on Home and the adherence chart. */
export function SplitsView() {
  const splits = useSplits();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!splits) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 p-4 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Splits</h1>
          <p className="text-sm text-muted">Your active split decides “Next up” on Home. Add the exercises you do on each day.</p>
        </div>
        {splits.length > 0 && !adding && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-2"><Plus className="size-4" aria-hidden /> New split</button>
        )}
      </header>

      {(splits.length === 0 || adding) && (
        <NewSplit first={splits.length === 0} onCreated={(id) => { setAdding(false); setEditing(id); }} />
      )}

      {splits.map((s) => (
        <section key={s.id} className="rounded-2xl border border-border bg-surface p-4 lg:p-5" aria-label={s.name}>
          {editing === s.id ? (
            <SplitEditor split={s} onDone={() => setEditing(null)} />
          ) : (
            <>
              <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold">{s.name}{s.isActive && <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-fg"><Check className="size-3" aria-hidden />Active</span>}</h2>
                  <p className="text-sm text-muted">{s.days.length} {s.days.length === 1 ? "day" : "days"} · target {s.targetDaysPerWeek} sessions per week</p>
                </div>
                <div className="flex gap-2">
                  {!s.isActive && <button type="button" onClick={() => void setActiveSplit(s.id)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-2">Set active</button>}
                  <button type="button" onClick={() => setEditing(s.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg"><Pencil className="size-4" aria-hidden /> Edit</button>
                </div>
              </header>
              {s.days.length === 0 ? (
                <p className="text-sm text-muted">No days yet. Tap Edit to add your first day.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {s.days.map((d) => (
                    <div key={d.id} className="rounded-xl bg-surface-2 p-4">
                      <h3 className="mb-2 text-sm font-semibold">{d.name}</h3>
                      {d.exercises.length === 0 ? <p className="text-sm text-muted">No exercises yet.</p> : (
                        <ol className="flex flex-col gap-1 text-sm">
                          {d.exercises.map((e) => (
                            <li key={e.id} className="flex justify-between gap-3"><span className="truncate">{e.exercise?.name}</span><span className="shrink-0 text-muted">{e.targetSets}×{e.targetReps}</span></li>
                          ))}
                        </ol>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}
