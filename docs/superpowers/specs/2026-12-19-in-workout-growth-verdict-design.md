# In-workout growth verdict (sub-project 1 of 4)

Status: draft for approval. Date: 2026-12-19.

## Intent and why

GymBuddy is a single-user, phone-first progression log (installed PWA, data in IndexedDB).
The user wants to see, while lifting, last session's sets beside today's, and to know whether
today was a **growth** session. Their rule: growth is judged by **weight x reps** (total load),
not by estimated 1RM.

Today the app judges by e1RM, which contradicts that rule. User's own example (bench press):

| | sets | total weight x reps | best e1RM | top weight |
|---|---|---|---|---|
| last session | 40x12, 40x2, 35x8 | 840 kg | 56.0 | 40 |
| today | 45x6, 40x8, 40x8 | 910 kg (+8.3%) | 54.0 | 45 |

By the user's rule this is growth. The app currently says "down" (session arrow, and set 1).

## Goals

- Each exercise card shows last session's sets and today's sets side by side.
- One verdict per exercise, by total weight x reps vs that exercise's previous session.
- A live "beat last time" bar while logging.
- The same verdict is used everywhere an up/down arrow is shown for an exercise session
  (exercise glance, history, laptop progression), so the app never contradicts itself.

## Non-goals (later sub-projects)

- Week-level verdicts, phone Progress tab, split progress screens (sub-project 2).
- Visual polish pass across the app: system theme, tab bar, sheets, keypad (sub-project 3).
- Off-phone cloud backup (sub-project 4).

## Anti-goals

- No verdict that disagrees with the weight x reps rule, even if e1RM says otherwise.
- No "down" label while a workout is still in progress (one set in, you are always below last time).
- No hidden trade-offs: top weight and e1RM stay visible as secondary chips.

## Constraints

- PWA on iOS Safari, offline, local-first (Dexie). No new dependencies, no server.
- Existing tokens and components (Tailwind tokens in `globals.css`, `StatTile`, `Sparkline`).
- Weights in kg. Min tap target 44px.
- Next.js 16 here has breaking changes: read the relevant guide in `node_modules/next/dist/docs/`
  before writing Next-specific code (see `AGENTS.md`).
- Existing data must keep working; no schema change is needed (verdict is derived).

## Approaches considered

1. **Verdict at exercise level; set rows show last time as plain reference, no arrows. (chosen)**
   Matches the user's rule; no contradictions between rows and verdict.
2. Per-set e1RM arrows plus exercise verdict. Rejected: in the example set 1 shows down while the
   exercise shows growth.
3. Per-set weight x reps deltas (-210, +240, +40). Rejected: accurate but noisy; the user must add up.

## Decisions (user-confirmed unless marked "my call")

- **Verdict** = total weight x reps (sum over completed sets) of this session vs the previous
  session containing that exercise (`lastSessionSets`; not calendar-based).
  - growth: > +2%; down: < -2%; same: within +/-2%. **The 2% band is my call.**
  - Any higher total counts as growth even with more sets; the card shows a "+N set" tag. (user: option A)
  - Previous total 0 or no previous session: no verdict ("First time", or "Bodyweight, not scored").
- **While logging**: card shows running total vs last total and a progress bar to "beat it".
  The badge flips to "Growth" when the running total exceeds last total by more than 2%. Same/Down
  are shown only once the workout is finished (summary, history, exercise screens). **My call.**
- **Secondary chips**: top weight delta, best e1RM delta, set-count delta. Informational, no verdict colour.
- **Set rows**: two-column "Last | Today" per set number; last-session sets beyond today's count are
  shown dimmed; no per-set arrows. The per-set PR trophy and rest/note affordances stay.
- **Replace** the e1RM-based `change` in `exerciseSessions` with the weight x reps verdict; keep
  `e1rmDelta` for the chip. This also changes the laptop arrows (intended, for consistency).
- Skipped exercises and unticked sets do not count toward the running total.

## Test fixture (must pass)

Bench example above: last 840, today 910, +8.3% => growth; best e1RM delta -2.0; top weight +5;
set-count delta 0. Plus: +1 set with higher total => growth with "+1 set"; within 2% => same;
< -2% => down; no history => none; zero-weight history => not scored.

## Left to the builder

Exact visual styling, bar animation, copy and spacing (follow the UX-design and data-viz guidance,
reuse tokens); where the pure function lives (suggest `src/lib/domain/compare.ts`, next to
`compareSet`, with tests first); how summary and history surface the verdict.

## Implementation notes (2026-12-19)

- **"Last | Today" layout.** A literal two-column table does not fit a 375px phone next to two 44px steppers and the tick.
  Built as last-session chips in the card header (chips beyond today's row count are dimmed) plus the existing per-row
  "Last w x r" caption. No per-set arrows.
- **Chip policy on the live card.** Zero-valued chips are omitted. Top-weight and e1RM chips appear once a set is ticked.
  The set-count chip appears only when there are MORE sets than last time; "fewer sets" is just "not done yet" mid-workout.
- **Sparkline** on the exercise card now trends total weight x reps (was e1RM). The phone exercise list/glance sparklines
  still show e1RM; they belong to sub-project 2.
- **Laptop progression table** "vs prev" now shows the weight x reps percent change instead of an e1RM delta.
- **Where the verdict shows:** live card, post-workout summary ("N of M lifts grew"), History session detail, phone exercise
  glance, laptop progression table.
- **Not verified visually:** no browser was available while building; layout at phone width and the tick/untick
  interaction were checked by render tests, typecheck, lint and a production build only.
