# Progress tab — design (sub-project 2)

**Status:** approved by delegation ("do it all", 2026-12-19). Decisions below are the builder's calls, listed so they can be overturned.

## Intent
After the gym, show progress of **the week**, **each split day** and **each exercise**, judged by the same rule as the workout card: total weight x reps vs the previous comparable period. Phone-first; no chart library on phone.

## The rule (unchanged)
Growth > +2%, Down < -2%, Same within +/-2% (edges inclusive in Same, percent rounded to 4 dp). No baseline, or baseline total <= 0 = no verdict. A higher total with more sets still counts.

## What the screen shows (top to bottom)
1. **This week** (Mon-Sun, local time): total kg lifted, sessions, PRs, and the verdict vs the previous *trained* week. While the week is open it never says Same/Down: it shows "N kg to growth" and a bar, exactly like the workout card.
2. **Last 8 weeks**: one row per week: label, proportional bar, total, verdict badge ("Rest week" when nothing was logged). Bars never carry meaning alone: every row also has the number and the badge word.
3. **By split day** (active split's days): last finished session of that day: volume, verdict vs the previous session of the *same day*, "N of M lifts grew", trend sparkline of the last 8 sessions. Tap opens that workout.
4. **Exercise movers** (last 30 days): the latest finished session of each exercise that has a verdict, split into Growing (best first) and Down (worst first), top 5 each. Tap opens the exercise.

## Rulings
- Baseline for a week = the previous week with any volume (a skipped week is not "0 kg" to beat). Same idea as exercises, which compare to the previous *session*.
- Week/day/exercise verdicts count only **finished** sessions for finished periods; the open session counts toward the current week live (as Home already does) but never produces a day or mover verdict.
- Sessions per week counts every non-deleted session started that week (same as Home's strip), so the two screens agree.
- Bottom nav: **Progress replaces the Splits tab** (Splits stays one tap away under More, and in the laptop sidebar). Laptop sidebar gains Progress.
- Bodyweight-only exercises (0 kg) are not scored, as before.

## Non-goals
Charts on phone, goals/targets, per-muscle-group verdicts, sharing, cloud sync.

## Anti-goals
A mid-week "Down" that discourages (live state never shows it); colour as the only carrier of meaning.
