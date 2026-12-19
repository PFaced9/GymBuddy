# In-workout growth verdict Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Judge every exercise session by total weight x reps against its previous session, and show that verdict (with a live "beat last time" bar) on the workout screen, the post-workout summary, history and exercise screens.

**Architecture:** One pure function `compareExercise` in `src/lib/domain/compare.ts` produces the verdict and secondary deltas. `exerciseSessions` (analytics) attaches its result to every session row (`compare`), replacing the e1RM-based `change`/`e1rmDelta`. UI reads that: a new `GrowthStrip` on the exercise card for live state, a shared `VerdictBadge` elsewhere. No schema change; everything is derived.

**Tech Stack:** Next.js 16 (client components only, no Next-specific APIs added), React 19, Dexie, Tailwind 4 tokens, Vitest (node env, `src/**/*.test.ts` only), lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-19-in-workout-growth-verdict-design.md`

## Global Constraints

- Verdict = sum(weight x reps) of this session vs the previous session containing that exercise; growth > +2%, down < -2%, same within +/-2% (boundaries inclusive in "same").
- A higher total counts as growth even with more sets; show a set-count chip ("+1 set").
- No baseline or previous total <= 0: no verdict ("First time" / "not scored").
- While a workout is open the UI never shows "Down" or "Same"; only progress toward beating last time, flipping to Growth.
- Top weight, best e1RM and set-count deltas are neutral secondary chips, never verdict-coloured.
- Status colour is never alone: icon + text always (`--good` growth, `--serious` down, muted same).
- PWA/iOS Safari, offline, no new dependencies, no schema change, kg only, tap targets >= 44px.
- Unticked sets do not count; skipped exercises show no strip.
- Commit locally per task. Do NOT push (a push to `main` redeploys the live site).

## Review Focus

- Unticking a set mid-workout lowers the total: the badge must fall back from Growth to "to beat", never stick. (Task 1 test, derived purely from inputs.)
- Bodyweight / zero-weight history (previous total 0): no verdict, no divide-by-zero, no "NaN%". (Task 1 test.)
- Fewer sets than last time (a row was removed): verdict still by totals, set chip shows "-1 set", last-session chips beyond today's row count are dimmed. (Task 1 test + Task 4.)
- Exactly +2% / -2% and decimal weights (float noise, e.g. 62.5 or 856.8 totals) must land in "same". (Task 1 test.)
- Opening an OLD session in History compares it to ITS predecessor, not to the latest session. (Task 2 test.)

---

### Task 1: `compareExercise` domain function

**Files:**
- Modify: `src/lib/domain/compare.ts` (append; keep `referenceSet`, `compareSet`)
- Test: `src/lib/domain/compare-exercise.test.ts` (create)

**Interfaces:**
- Consumes: `SetRef { weight: number; reps: number }`, `e1rm(weight, reps)` from `./e1rm`.
- Produces (exported from `compare.ts`):
  - `const GROWTH_BAND = 0.02`
  - `type ExerciseVerdict = "growth" | "same" | "down"`
  - `interface ExerciseComparison { currentTotal: number; lastTotal: number; delta: number; pct: number | null; verdict: ExerciseVerdict | null; progress: number | null; toGrowth: number | null; setCountDelta: number; topWeightDelta: number; e1rmDelta: number }`
  - `compareExercise(current: readonly SetRef[], last: readonly SetRef[] | null | undefined): ExerciseComparison | null` (null = no baseline, i.e. `last` null/undefined/empty)
  - `type LiveState = "no-baseline" | "not-scored" | "chasing" | "growth"`
  - `liveState(cmp: ExerciseComparison | null): LiveState`
- Semantics: `pct` = `delta / lastTotal` rounded to 4 dp, `null` when `lastTotal <= 0`; `verdict` null exactly when `pct` is null; `progress` = `currentTotal / (lastTotal * (1 + GROWTH_BAND))` clamped to [0,1] (null when not scored); `toGrowth` = smallest whole number of kg that, added to `currentTotal`, makes the verdict "growth" (0 when already growth, null when not scored); `e1rmDelta` = best e1RM now minus best e1RM last, rounded to 1 dp; `topWeightDelta` = max weight now minus max weight last (0 if `current` empty means currentTop 0).

- [ ] **Step 1: Write failing tests** in `compare-exercise.test.ts` using fixtures `LAST = [{40,12},{40,2},{35,8}]`, `TODAY = [{45,6},{40,8},{40,8}]`:
  - `bench example`: `compareExercise(TODAY, LAST)` matches `{ currentTotal: 910, lastTotal: 840, delta: 70, pct: 0.0833, verdict: "growth", progress: 1, toGrowth: 0, setCountDelta: 0, topWeightDelta: 5, e1rmDelta: -2 }`.
  - `no baseline`: `compareExercise(TODAY, null)`, `(TODAY, undefined)` and `(TODAY, [])` are `null`.
  - `extra set counts`: `compareExercise([...TODAY, {weight:40,reps:5}], LAST)` has `verdict "growth"` and `setCountDelta 1`.
  - `boundaries` with `last=[{weight:50,reps:10}]` (500): current total 510 -> `verdict "same"`, `toGrowth 1`; 511 (`[{weight:511,reps:1}]`) -> `"growth"`, `toGrowth 0`; 490 -> `"same"`; 489 -> `"down"`.
  - `float noise`: `last=[{weight:840,reps:1}]`, current `[{weight:856.8,reps:1}]` is `"same"` (exactly +2%).
  - `bodyweight baseline`: last `[{weight:0,reps:12}]` gives `verdict null`, `pct null`, `progress null`, `toGrowth null`, no NaN anywhere.
  - `unticking`: `compareExercise(TODAY.slice(0,1), LAST)` is not growth (`verdict "down"`, `toGrowth` > 0).
  - `liveState`: `null` -> `"no-baseline"`; bodyweight -> `"not-scored"`; `TODAY.slice(0,1)` vs LAST -> `"chasing"` (never "down"); `TODAY` vs LAST -> `"growth"`; `[]` current vs LAST -> `"chasing"`; a "same" result (500 vs 510) -> `"chasing"`.
- [ ] **Step 2: Run** `npx vitest run src/lib/domain/compare-exercise.test.ts` — expect FAIL (exports missing).
- [ ] **Step 3: Implement** the interfaces above in `compare.ts`. Compute `toGrowth` consistently with `verdict` (e.g. start from the analytic estimate and adjust so `toGrowth - 1` is not growth and `toGrowth` is); `liveState` maps verdict "growth" -> "growth", null verdict -> "not-scored", otherwise "chasing".
- [ ] **Step 4: Run** the file again, then `npm test` — expect all PASS (existing 85 + new).
- [ ] **Step 5: Commit** `feat(domain): compareExercise weight x reps growth verdict`.

---

### Task 2: Attach the verdict to exercise session rows

**Files:**
- Modify: `src/lib/analytics/index.ts` (`ExerciseSessionRow`, `exerciseSessions`, new `sessionExerciseVerdicts`)
- Modify: `src/features/progression/exercise-glance.tsx` (arrows at lines ~56-58)
- Modify: `src/features/progression/exercise-progression.tsx` ("vs prev" cell at lines ~129-134; imports)
- Test: `src/lib/analytics/analytics.test.ts` (create)

**Interfaces:**
- Consumes: `compareExercise`, `ExerciseComparison` (Task 1); `SetFact` (analytics).
- Produces:
  - `ExerciseSessionRow` loses `change` and `e1rmDelta`, gains `compare: ExerciseComparison | null` (null for the first session). `volume`, `bestE1rm`, `topWeight`, etc. stay.
  - `sessionExerciseVerdicts(facts: readonly SetFact[], sessionId: string): { exerciseId: string; compare: ExerciseComparison | null }[]` — one entry per exercise in that session, in set order of first appearance, `compare` taken from that exercise's `exerciseSessions` row for `sessionId`.

- [ ] **Step 1: Write failing tests** in `analytics.test.ts` with a local `fact()` helper building `SetFact`s (bench, three sessions `s1` 2026-12-01 = LAST sets, `s2` 2026-12-08 = TODAY sets, `s3` 2026-12-15 = `[{40,5},{40,5}]`):
  - `exerciseSessions` rows: `rows[0].compare` is `null`; `rows[1].compare?.verdict` is `"growth"` with `delta 70`; `rows[2].compare?.verdict` is `"down"`.
  - `old session baseline`: the `s2` row still compares to `s1` although `s3` exists later.
  - `sessionExerciseVerdicts(facts, "s2")` returns one entry for bench whose `compare.verdict` is `"growth"`; for a session with two exercises it returns two entries in order.
- [ ] **Step 2: Run** `npx vitest run src/lib/analytics/analytics.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the row change (`compare: compareExercise(r.sets, prev.sets)` for index > 0) and `sessionExerciseVerdicts`. Update `exercise-glance.tsx`: `VerdictBadge` does not exist yet, so keep the existing icon+colour pattern but drive it from `r.compare?.verdict` ("growth" -> ArrowUp/`--good`, "down" -> ArrowDown/`--serious`, "same" -> Equal/muted) with aria-labels "Growth vs previous session" etc.; Task 3 swaps in `VerdictBadge`. Update `exercise-progression.tsx` "vs prev" cell: `compare === null` -> "first"; `verdict === null` -> "—"; else icon + `±N%` (rounded to 1 dp from `pct * 100`) using the same colours.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck` — expect PASS (no remaining references to `change` / `e1rmDelta`: `grep -rn "e1rmDelta\|\.change\b" src` returns nothing outside tests).
- [ ] **Step 5: Commit** `feat(analytics): attach weight x reps verdict to exercise session rows`.

---

### Task 3: Formatting helpers and `VerdictBadge`

**Files:**
- Modify: `src/lib/format.ts` (append)
- Create: `src/components/shared/verdict-badge.tsx`
- Modify: `src/features/progression/exercise-glance.tsx` (use the badge)
- Test: `src/lib/format.test.ts` (create)

**Interfaces:**
- Produces:
  - `fmtSignedKg(n: number): string` — `+70 kg`, `−70 kg` (U+2212 minus, as in `set-row`), `0 kg` for 0; whole numbers without decimals, otherwise 1 dp.
  - `fmtPct(p: number): string` — fraction in, `+8.3%`, `−4.0%`, `0%`; 1 dp, U+2212 minus.
  - `VerdictBadge({ verdict, detail?, className? }: { verdict: ExerciseVerdict; detail?: string; className?: string })` — pill with icon + label ("Growth" / "Same" / "Down") and optional detail text; `--good` / muted / `--serious`; `aria-label` = label + detail.

- [ ] **Step 1: Write failing tests** in `format.test.ts`: `fmtSignedKg(70) === "+70 kg"`, `fmtSignedKg(-2.5) === "−2.5 kg"`, `fmtSignedKg(0) === "0 kg"`; `fmtPct(0.0833) === "+8.3%"`, `fmtPct(-0.04) === "−4.0%"`, `fmtPct(0) === "0%"`.
- [ ] **Step 2: Run** `npx vitest run src/lib/format.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** helpers and `VerdictBadge` (reuse `cn`, lucide `ArrowUp/Equal/ArrowDown`). In `exercise-glance.tsx` render `<VerdictBadge verdict=... detail={fmtPct(pct)} />` per session row when `compare?.verdict` is set (keep the row layout; badge replaces the icon-only arrows).
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` — expect PASS.
- [ ] **Step 5: Commit** `feat(ui): VerdictBadge and signed kg/percent formatters`.

---

### Task 4: Exercise card — growth strip, last-session chips, quieter set rows

**Files:**
- Create: `src/features/logging/growth-strip.tsx`
- Modify: `src/features/logging/exercise-card.tsx` (header, strip, chips; pass `lastCount`)
- Modify: `src/features/logging/set-row.tsx` (remove per-set verdict)
- Modify: `src/features/logging/active-session.tsx` (`CardContext.trend` -> volume series)

**Interfaces:**
- Consumes: `compareExercise`, `liveState`, `ExerciseComparison` (Task 1); `VerdictBadge`, `fmtSignedKg`, `fmtPct` (Task 3).
- Produces: `GrowthStrip({ cmp }: { cmp: ExerciseComparison | null })`.
- `SetRow` props lose nothing but stop computing `compareSet`; `describeDelta` is deleted (only `set-row.tsx` uses it).

- [ ] **Step 1: Implement `GrowthStrip`** — by `liveState(cmp)`: `no-baseline` -> "First time — no baseline yet."; `not-scored` -> "No weight to compare — not scored."; `chasing` -> "Total {currentTotal} / {lastTotal} kg", a progress bar (`role="progressbar"`, value = `progress`), and "{toGrowth} kg to beat last time"; `growth` -> `VerdictBadge growth` with detail `fmtSignedKg(delta) · fmtPct(pct)`, full bar. When `cmp` exists, also three neutral chips: "Top weight {fmtSignedKg(topWeightDelta)}", "e1RM {signed, 1 dp}", "Sets {+N / −N / =}" (`+1 set` wording when |N|=1). The status line is `aria-live="polite"`. Never renders "Down"/"Same".
- [ ] **Step 2: Wire into `exercise-card.tsx`**: compute `cmp = compareExercise(rows.filter(r => r.done), ctx.last?.sets ?? null)` on every render; render `<GrowthStrip cmp={cmp} />` under the header. Replace the "date: sets" text with a "Last · {fmtDay}" label plus a `<ul aria-label="Last session sets">` of chips `{weight}×{reps}`; chips with index >= `rows.length` get `opacity-40`. Keep Sparkline (now volume series, label "Total weight × reps trend"), Best set line, Skip, PR badge.
- [ ] **Step 3: `set-row.tsx`**: delete `compareSet`/`VERDICT`/`describeDelta` usage and the arrow icons; the second line keeps "Last {w}×{r}" (numbers `text-text`), PR badge, rest taken, note button.
- [ ] **Step 4: `active-session.tsx`**: `trend: exerciseSessions(facts, id).map((r) => r.volume)`.
- [ ] **Step 5: Verify** `npm test && npm run typecheck && npm run lint` pass; then in a browser (demo data: Settings -> Explore with demo data -> Start a workout) confirm: strip shows "to beat" before ticking; ticking sets raises the bar; passing +2% flips to Growth; unticking flips back; no arrows on set rows; chips beyond the row count dim after "Remove last set". If no browser tool is available, say so explicitly instead of claiming this was checked.
- [ ] **Step 6: Commit** `feat(logging): live growth strip and last-session chips on exercise cards`.

---

### Task 5: Verdicts in the summary and history detail

**Files:**
- Modify: `src/features/logging/active-session.tsx` (`Summary`)
- Modify: `src/features/history/session-detail.tsx`

**Interfaces:**
- Consumes: `sessionExerciseVerdicts` (Task 2), `VerdictBadge`, `fmtSignedKg`, `fmtPct` (Task 3).

- [ ] **Step 1: Summary** — below the stat tiles add a "Progress" list: one row per exercise (name, `VerdictBadge` + `fmtSignedKg(delta)`/`fmtPct(pct)` detail; "First time" or "Not scored" text when `compare` is null / verdict null) and a line "{n} of {m} lifts grew" counting `verdict === "growth"` over scored lifts.
- [ ] **Step 2: Session detail** — in each exercise section header add the same badge + detail beside the exercise name.
- [ ] **Step 3: Verify** `npm test && npm run typecheck && npm run lint`; in the browser finish a demo workout and open it from History: both show the same verdict. (Same honesty rule as Task 4 if no browser.)
- [ ] **Step 4: Commit** `feat(history): weight x reps verdict in workout summary and session detail`.

---

### Task 6: Full verification and spec note

**Files:**
- Modify: `docs/superpowers/specs/2026-12-19-in-workout-growth-verdict-design.md` (append "Implementation notes")

- [ ] **Step 1:** `npm test && npm run typecheck && npm run lint && npm run build` — all pass.
- [ ] **Step 2:** Append to the spec: the "Last | Today" table was realised as last-session chips in the card header plus the per-row "Last w×r" caption, because 44px steppers plus a Last column do not fit a 375px phone; list any other deviation found.
- [ ] **Step 3:** Review `git diff main...HEAD` for leftovers (`grep -rn "describeDelta\|e1rmDelta\|\.change\b" src`), then report to the user what was verified and what was not (browser checks), and that nothing was pushed.
- [ ] **Step 4: Commit** `docs: implementation notes for growth verdict`.
