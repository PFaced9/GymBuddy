"use client";
import { ChevronLeft, Timer, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatStrip } from "@/components/shared/stat-strip";
import { VerdictChips } from "@/components/shared/verdict-chips";
import { VerdictLine } from "@/components/shared/verdict-line";
import { prMapForExercise, sessionExerciseVerdicts } from "@/lib/analytics";
import { deleteSession } from "@/lib/db/actions";
import { useExercises, useSession, useSetFacts, useSplits } from "@/lib/db/hooks";
import { fmtClock, fmtDay, fmtDuration, fmtWeight, volumeParts } from "@/lib/format";

export function SessionDetail({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const session = useSession(sessionId);
  const facts = useSetFacts();
  const exercises = useExercises();
  const splits = useSplits();
  const [confirm, setConfirm] = useState(false);

  const detail = useMemo(() => {
    if (!facts || !exercises) return null;
    const mine = facts.filter((f) => f.sessionId === sessionId);
    const order = [...new Set(mine.sort((a, b) => a.setNumber - b.setNumber).map((f) => f.exerciseId))];
    const exName = new Map(exercises.map((e) => [e.id, e.name]));
    const verdict = new Map(sessionExerciseVerdicts(facts, sessionId).map((v) => [v.exerciseId, v.compare]));
    const groups = order.map((id) => {
      const prs = prMapForExercise(facts, id);
      return { id, name: exName.get(id) ?? "Exercise", compare: verdict.get(id) ?? null, sets: mine.filter((f) => f.exerciseId === id).sort((a, b) => a.setNumber - b.setNumber).map((s) => ({ ...s, pr: prs.has(s.setId) })) };
    });
    return { groups, sets: mine.length, volume: mine.reduce((a, f) => a + f.volume, 0), prs: groups.filter((g) => g.sets.some((s) => s.pr)).length };
  }, [facts, exercises, sessionId]);

  if (session === null) return <div className="p-6"><EmptyState icon="alert" title="Workout not found" action={{ label: "Back to history", href: "/history" }} /></div>;
  if (!session || !detail || !splits) return <div className="p-4 text-sm text-muted" role="status">Loading…</div>;
  const dayName = splits.flatMap((s) => s.days).find((d) => d.id === session.splitDayId)?.name ?? "Workout";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 lg:p-8">
      <Link href="/history" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm text-muted"><ChevronLeft className="size-4" aria-hidden /> History</Link>
      <header>
        <h1 className="text-2xl font-semibold">{dayName}</h1>
        <p className="text-sm text-muted">{fmtDay(session.startedAt)} · {fmtDuration(session.startedAt, session.endedAt)}</p>
      </header>
      <StatStrip
        label="Workout totals"
        items={[
          { label: "Sets", value: String(detail.sets), hint: "logged" },
          { label: "Volume", value: volumeParts(detail.volume).value, unit: volumeParts(detail.volume).unit === "t" ? "tonnes" : "kg", hint: "lifted" },
          { label: "PRs", value: String(detail.prs), hint: "new records" },
        ]}
      />
      {detail.groups.length === 0 ? (
        <EmptyState icon="dumbbell" title="No sets in this workout" />
      ) : (
        detail.groups.map((g) => (
          <section key={g.id} className="card p-4" aria-label={g.name}>
            <div className="mb-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 font-semibold"><Link href={`/exercises?id=${g.id}`} className="hover:underline">{g.name}</Link></h2>
                <VerdictLine compare={g.compare} />
              </div>
              <VerdictChips compare={g.compare} />
            </div>
            <ol className="divide-y divide-border text-sm">
              {g.sets.map((s, i) => (
                <li key={s.setId} className="py-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 text-muted">{i + 1}</span>
                    <span className="flex-1 font-medium">{fmtWeight(s.weight)} kg × {s.reps}</span>
                    {s.restSec !== null && <span className="mr-3 inline-flex items-center gap-1 text-xs text-muted"><Timer className="size-3.5" aria-hidden /><span className="sr-only">Rested </span>{fmtClock(s.restSec)}</span>}
                    {s.pr && <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold-text"><Trophy className="size-3.5" aria-hidden /> PR</span>}
                  </div>
                  {s.note && <p className="pl-6 pt-0.5 text-sm italic text-muted">“{s.note}”</p>}
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
      {!confirm ? (
        <button type="button" onClick={() => setConfirm(true)} className="min-h-11 self-start rounded-xl px-3 text-sm font-medium text-danger">Delete workout</button>
      ) : (
        <div role="alertdialog" aria-label="Confirm delete" className="card p-4">
          <p className="font-medium">Delete this workout and its {detail.sets} sets?</p>
          <p className="text-sm text-muted">It is removed from your history and stats.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => void deleteSession(sessionId).then(() => router.replace("/history"))} className="min-h-11 flex-1 rounded-xl bg-danger/15 text-sm font-semibold text-danger">Delete</button>
            <button type="button" onClick={() => setConfirm(false)} className="min-h-11 flex-1 rounded-xl bg-surface-2 active:bg-border text-sm font-medium">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
