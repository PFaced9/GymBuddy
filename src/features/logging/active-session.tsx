"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Plus, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { Sheet } from "@/components/shared/sheet";
import { StatTile } from "@/components/shared/stat-tile";
import { VerdictChips } from "@/components/shared/verdict-chips";
import { VerdictLine } from "@/components/shared/verdict-line";
import { bestSet, exerciseVolumeTrend, lastSessionSets, prMapForExercise, sessionExerciseVerdicts } from "@/lib/analytics";
import { db } from "@/lib/db/dexie";
import { addExerciseToSession, createExercise, deleteSession, finishSession, setExerciseSkipped } from "@/lib/db/actions";
import { autoBackup } from "@/lib/cloud-backup/browser";
import { useExercises, useSession, useSetFacts } from "@/lib/db/hooks";
import { fmtClock, fmtDuration, fmtWeight, volumeParts } from "@/lib/format";
import { ExerciseCard, type CardContext } from "./exercise-card";
import { ExercisePicker } from "./exercise-picker";
import { RestTimer } from "./rest-timer";

function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Keeps the screen on while a workout is open so the rest timer and set entry aren't interrupted by auto-lock. */
function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) void l.release(); else lock = l;
      } catch { /* denied (e.g. low battery): the workout still works */ }
    };
    void acquire();
    const onVisible = () => { if (document.visibilityState === "visible") void acquire(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVisible); void lock?.release(); };
  }, [active]);
}

export function ActiveSession({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const session = useSession(sessionId);
  const exercises = useExercises();
  const facts = useSetFacts();
  const sets = useLiveQuery(() => db.sessionSets.where("sessionId").equals(sessionId).filter((s) => !s.deletedAt).toArray(), [sessionId]);
  const dayId = session?.splitDayId ?? null;
  const dayExs = useLiveQuery(async () => (dayId ? db.splitDayExercises.where("splitDayId").equals(dayId).toArray() : []), [dayId]);
  const day = useLiveQuery(async () => (dayId ? ((await db.splitDays.get(dayId)) ?? null) : null), [dayId]);
  const now = useNow();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  useWakeLock(!!session && !session.endedAt);

  const ctxByEx = useMemo(() => {
    const m = new Map<string, CardContext>();
    if (!facts || !session) return m;
    for (const id of session.plan) {
      const target = dayExs?.find((d) => d.exerciseId === id);
      m.set(id, {
        last: lastSessionSets(facts, id, session.id),
        trend: exerciseVolumeTrend(facts, id, session.id), // without today: a half-logged workout is not a crash
        best: bestSet(facts, id),
        prTypes: prMapForExercise(facts, id),
        targetSets: target?.targetSets ?? 3,
        targetReps: target?.targetReps ?? 10,
      });
    }
    return m;
  }, [facts, session, dayExs]);

  if (session === null) {
    return <div className="grid min-h-dvh place-items-center p-6"><EmptyState icon="alert" title="Workout not found" body="It may have been discarded." action={{ label: "Back to home", href: "/" }} /></div>;
  }
  if (!session || !sets || !facts || !exercises || dayExs === undefined || day === undefined) {
    return <div className="grid min-h-dvh place-items-center" role="status"><span className="text-sm text-muted">Loading workout…</span></div>;
  }
  if (session.endedAt) return <Summary sessionId={sessionId} />;

  const exById = new Map(exercises.map((e) => [e.id, e]));
  const elapsed = Math.max(0, Math.floor((now - new Date(session.startedAt).getTime()) / 1000));

  const lastCompletedAt = sets.reduce<string | null>((m, x) => (x.completedAt && (!m || x.completedAt > m) ? x.completedAt : m), null);

  const onFinish = () => {
    if (sets.length === 0) { setConfirmDiscard(true); return; }
    void finishSession(sessionId).then(() => autoBackup("finish")); // upload to the cloud copy, if set up; never blocks or errors here
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-bg/90 px-2 py-2 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-1">
          <Link href="/" aria-label="Back to home — workout stays open" className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:text-text">
            <ChevronLeft className="size-6" aria-hidden />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold leading-tight">{day?.name ?? "Workout"}</h1>
            <p className="text-xs text-muted" aria-live="off">{fmtClock(elapsed)} · {sets.length} {sets.length === 1 ? "set" : "sets"} logged</p>
          </div>
        </div>
        <button type="button" onClick={onFinish} className="min-h-11 shrink-0 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg">
          Finish
        </button>
      </header>

      {confirmDiscard && (
        <div role="alertdialog" aria-label="Discard empty workout" className="m-2 card p-4">
          <p className="font-medium">No sets logged yet.</p>
          <p className="mt-0.5 text-sm text-muted">Discard this workout?</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { void deleteSession(sessionId).then(() => router.replace("/")); }} className="min-h-11 flex-1 rounded-xl bg-danger/15 text-sm font-semibold text-danger">Discard</button>
            <button type="button" onClick={() => setConfirmDiscard(false)} className="min-h-11 flex-1 rounded-xl bg-surface-2 active:bg-border text-sm font-medium">Keep logging</button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 p-2 pb-28">
        {session.plan.length === 0 && (
          <EmptyState icon="dumbbell" title="Empty workout" body="Add the first exercise to start logging." />
        )}
        {session.plan.map((id) => {
          const ex = exById.get(id);
          const ctx = ctxByEx.get(id);
          if (!ex || !ctx) return null;
          return (
            <ExerciseCard
              key={id}
              sessionId={sessionId}
              exercise={ex}
              ctx={ctx}
              persisted={sets.filter((s) => s.exerciseId === id)}
              skipped={session.skipped.includes(id)}
              onSkip={() => void setExerciseSkipped(sessionId, id, true)}
              onUnskip={() => void setExerciseSkipped(sessionId, id, false)}
            />
          );
        })}
        <button type="button" onClick={() => setPickerOpen(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm font-medium text-accent-text">
          <Plus className="size-4" aria-hidden /> Add exercise
        </button>
      </div>

      <RestTimer lastCompletedAt={lastCompletedAt} now={now} />

      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="Add exercise">
        <ExercisePicker
          exercises={exercises}
          exclude={new Set(session.plan)}
          onPick={(id) => { void addExerciseToSession(sessionId, id); setPickerOpen(false); }}
          onCreate={(name, group) => { void createExercise(name, group).then((id) => addExerciseToSession(sessionId, id)); setPickerOpen(false); }}
        />
      </Sheet>
    </div>
  );
}

function Summary({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const session = useSession(sessionId);
  const facts = useSetFacts();
  const exercises = useExercises();
  if (!session || !facts || !exercises) return null;
  const mine = facts.filter((f) => f.sessionId === sessionId);
  const volume = mine.reduce((a, f) => a + f.volume, 0);
  const exName = new Map(exercises.map((e) => [e.id, e.name]));
  const verdicts = sessionExerciseVerdicts(facts, sessionId);
  const scored = verdicts.filter((v) => v.compare?.verdict);
  const grew = scored.filter((v) => v.compare?.verdict === "growth").length;
  const prLines = [...new Set(mine.map((f) => f.exerciseId))].flatMap((exId) => {
    const prs = prMapForExercise(facts, exId);
    const hit = mine.filter((f) => f.exerciseId === exId && prs.has(f.setId));
    if (hit.length === 0) return [];
    const top = hit.reduce((a, b) => (b.e1rm > a.e1rm ? b : a));
    return [{ exId, text: `${exName.get(exId) ?? "Exercise"} — ${fmtWeight(top.weight)}×${top.reps}` }];
  });
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 p-4">
      <div>
        <h1 className="text-2xl font-semibold">Workout saved</h1>
        <p className="text-sm text-muted">Nice work. Everything is stored on this device.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Sets" value={String(mine.length)} />
        <StatTile label="Volume" value={volumeParts(volume).value} unit={volumeParts(volume).unit} />
        <StatTile label="Duration" value={fmtDuration(session.startedAt, session.endedAt)} />
        <StatTile label="PRs" value={String(prLines.length)} />
      </div>
      {verdicts.length > 0 && (
        <section className="card p-4" aria-label="Progress against last time">
          <h2 className="text-sm font-semibold text-muted">
            Against last time{scored.length > 0 && <span className="font-normal"> · {grew} of {scored.length} {scored.length === 1 ? "lift" : "lifts"} grew</span>}
          </h2>
          <ul className="mt-1 divide-y divide-border">
            {verdicts.map((v) => (
              <li key={v.exerciseId} className="py-2 text-sm">
                <div className="flex min-h-9 items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{exName.get(v.exerciseId) ?? "Exercise"}</span>
                  <VerdictLine compare={v.compare} />
                </div>
                <VerdictChips compare={v.compare} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {prLines.length > 0 && (
        <ul className="card p-4 text-sm">
          {prLines.map((p) => <li key={p.exId} className="flex items-center gap-2 py-1"><Trophy className="size-4 shrink-0 text-gold-text" aria-hidden />{p.text}</li>)}
        </ul>
      )}
      <button type="button" onClick={() => router.push("/")} className="min-h-14 rounded-xl bg-accent text-base font-semibold text-accent-fg">Done</button>
    </div>
  );
}
