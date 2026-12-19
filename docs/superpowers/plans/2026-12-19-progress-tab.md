# Progress tab Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** A phone Progress screen with week, split-day and exercise verdicts on the weight x reps rule.
**Architecture:** One new pure total-vs-total comparison (`compareTotals`) shared with `compareExercise`; three pure analytics functions in a new `src/lib/analytics/progress.ts`; a client feature `src/features/progress/` rendered by `/progress`; nav + service-worker route updated.
**Tech Stack:** Next.js 16 client pages, Dexie hooks, Vitest (node env, `renderToStaticMarkup` for components), Tailwind tokens from `globals.css`.
**Spec:** `docs/superpowers/specs/2026-12-19-progress-tab-design.md`

## Global Constraints
- Rule constants: `GROWTH_BAND = 0.02`; percent rounded to 4 dp; edges inclusive in "same".
- Week = Monday-Sunday (`date-fns` `weekStartsOn: 1`), local time.
- Copy: "to growth", "Rest week", "First week" (no baseline). Never "Down"/"Same" for the open week.
- Colour roles from `globals.css`: accent action, good = growth, serious = down. Meaning always also in a word.
- No new dependencies. Tests live in `src/**/*.test.ts` (no JSX in tests: use `createElement`).

## Review Focus
- A week straddling the DST change or year end still groups Mon-Sun.
- A skipped week between two trained weeks: baseline = previous trained week.
- Open (unfinished) session: counts toward this week, never toward a day/mover verdict.
- Split day never trained / only one session: "Not done yet" / no verdict, no crash.
- Exercise with a single session or bodyweight-only baseline: not a mover.
- Empty database: every section shows a useful empty state.

### Task 1: compareTotals
**Files:** Modify `src/lib/domain/compare.ts`; Test `src/lib/domain/compare-totals.test.ts`
**Produces:** `export interface TotalComparison { delta: number; pct: number | null; verdict: ExerciseVerdict | null; progress: number | null; toGrowth: number | null }`; `export function compareTotals(currentTotal: number, lastTotal: number): TotalComparison`. `compareExercise` is refactored to use it (behaviour unchanged; all existing tests stay green).
- [ ] Test: 910 vs 840 -> growth, pct 0.0833, toGrowth 0, progress 1.
- [ ] Test: exactly +2% -> same, progress < 1, toGrowth 1; just past -> growth.
- [ ] Test: lastTotal 0 -> pct/verdict/progress/toGrowth null, delta still computed.
- [ ] Test: below -2% -> down; current 0 vs 840 -> down, progress 0.
- [ ] Implement by extracting the verdict/toGrowth/progress block; run whole suite.
- [ ] Commit.

### Task 2: progress analytics
**Files:** Create `src/lib/analytics/progress.ts`; Test `src/lib/analytics/progress.test.ts`
**Consumes:** `SetFact`, `Session`, `exerciseSessions`, `sessionExerciseVerdicts`, `compareTotals`.
**Produces:**
- `weeklyProgress(facts, sessions, now: Date, weeks = 8): WeekProgress[]` newest first; `WeekProgress { weekStart: string /*yyyy-MM-dd Monday*/; sessions: number; volume: number; prs: number; inProgress: boolean; compare: (TotalComparison & { baselineWeekStart: string }) | null }`.
- `splitDayProgress(facts, sessions, days: {id:string;name:string}[]): DayProgress[]`; `DayProgress { splitDayId; name; finished: number; last: { sessionId; startedAt; volume; compare: TotalComparison | null; grew: number; scored: number } | null; trend: number[] /*<=8, oldest first*/ }`.
- `exerciseMovers(facts, sessions, now: Date, windowDays = 30): { growing: Mover[]; down: Mover[]; same: number }`; `Mover { exerciseId; sessionId; startedAt; pct: number; delta: number; verdict: "growth"|"down" }`.
- [ ] Tests (each RED first): week grouping Mon-Sun incl. Sunday 23:59 and Monday 00:00; skipped-week baseline; rest week rows present with volume 0 and null compare; first trained week null compare; open week `inProgress`; PR count per week; day: last vs previous same-day, grew/scored counts, open session ignored, never-trained day -> `last: null`; movers: window filter, single-session excluded, bodyweight excluded, sort order, open session excluded.
- [ ] Implement; run whole suite; commit.

### Task 3: UI, route, nav
**Files:** Create `src/features/progress/{progress-view.tsx,week-card.tsx,week-list.tsx,day-cards.tsx,movers.tsx}`, `src/app/(app)/progress/page.tsx`; Modify `src/components/shared/nav.tsx`, `public/sw.js` (ROUTES), Test `src/features/progress/progress.test.ts`
- [ ] Render tests: WeekCard growth / chasing (open week, no Down/Same word) / first week / rest; WeekList rest-week row and badge words; DayCards "Not done yet"; Movers empty state.
- [ ] Implement components with existing tokens (`card`, `fig`, `VerdictBadge`, `VerdictLine`, `StatStrip`, `Sparkline`, `fmtVolume`).
- [ ] Nav: BOTTOM = Home, Progress, History, Exercises, More; SIDEBAR gains Progress; SW ROUTES gains "/progress".
- [ ] typecheck, lint, tests, build; commit.

### Task 4: look at it
- [ ] Render in WebKit at iPhone 14 in both themes with demo data and an empty database; fix what looks wrong; final whole-branch review; fix pass.
