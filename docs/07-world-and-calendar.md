# 07: World and Calendar

How time passes in *Panvitium* and how the world answers the player. Decisions: ADR-044 (calendar) and
ADR-045 (stages, correspondence, living souls), as cut down by ADR-046 and re-timed by ADR-047 and ADR-048 (the inbox). Letters: `05-email-content.md`. Dated examples of a
whole slow and fast game: `review/mail-sample.md` (generated from the live code).

Everything under "The two layers" in `00-lore-bible.md` is author-only. No letter explains the
cause, and none is written by someone who knows it.

## 1. The calendar

| Rule | Value | Where |
|---|---|---|
| Opening | Thursday 1 January 2015, 09:00 | `CALENDAR_EPOCH` |
| Surface play | 1 day per 60 minutes of game time | `SURFACE_SECONDS_PER_DAY` |
| Completed descent | 4 calendar months, month ends clamped | `MONTHS_PER_DESCENT` |
| Game closed, menu open, Astiwihad's stillness | nothing | |

With no surface time between them, returns fall on 1 May 2015, 1 September 2015, 1 January 2016, and the
twelfth on 1 January 2019.

**Why a constant four months.** Eight scripted playthroughs of the real sim, from a player who buys one level per
descent to one who buys eight, all played to the naming of Semet:

| Profile | Hours of play | Descents | Final reach |
|---|---|---|---|
| 8 levels per descent | 27.3 | 5 | 2 × 10¹³ |
| 3 levels per descent | 9.4 | 12 | 3 × 10¹⁵ |
| 2 levels per descent | 11.8 | 17 | |
| 2 levels, half attention | 13.8 | 17 | |
| 1 level per descent | 12.7 | 33 | |
| 1 level, a third of the attention | 19.5 | 33 | 1 × 10²² |
| 1 level, Ira first | 17.2 | 33 | 3 × 10²⁰ |
| 1 level, no sigils | 24.8 | 33 | |

A game therefore ends between 2016 and 2026, and nobody dies of old age. The script is a competent player, not a person: treat the hours as a floor.

## 2. The stages

The world's stage follows `totalSoulsObtained`, which only a rewarded death raises and nothing lowers.

| Stage | Reach | What it looks like from the desk |
|---|---|---|
| 0 local | 0 | Footbridges, squashes, a missing dog |
| 1 regional | 10,000 | The hospital takes over the fairground, the insurers are gone, and then the last Almanac |
| 2 national | 100,000 | The parish calls itself a rock in a storm |
| 3 international | 1,000,000 | Nothing new of its own: what the stage before began goes on |
| 4 worldwide | 10,000,000 | Nothing new of its own: what the stage before began goes on |
| 5 civilizational | 1,000,000,000 | The parish asks what it is for |

Stages are dated once (`world.stageAt`). They are internal: no letter gives the count or says that it
knows one. Stages and years are independent, so a careful player can spend years in stage 0, and the
copies are written for both.

Continuing threads: the Riverside Almanac (footbridge, heron, the Pelhams' squash: opening, fair, fairground,
bridge, last number, from delight to despair) and Gideon (float, insurer, warehouses).

The country, the world abroad and the prominent Sin have had no letters since ADR-046. Their measures
(`world.stageAt`, `daysSinceStage`, `prominentSin`, `world.departureSin`), and since ADR-048 `playSeconds`, are kept and tested, and at present
nothing reads them.

## 3. When a letter is sent

`emails.ts` holds the one table. There is no background scheduler: the gap between bulletins, the choice by
stage and the letters dated inside an absence were retired by ADR-048.

1. The Almanac, the parish bulletins and Gideon's two world letters are sent the moment `totalSoulsObtained`
   reaches their mark. The stages of section 2 choose none of them.
2. Every other letter is armed when its trigger first holds and sent a fixed number of real minutes later.
3. An id already received, deleted or not, never comes again. No number of the Almanac follows a later one.

| Souls obtained | Letter |
|---|---|
| 24 | `newsletter-local` |
| 689 | `almanac-fair` |
| 990 | `parish-1` |
| 2,569 | `almanac-fairground` |
| 9,734 | `gideon-insurer` |
| 34,090 | `almanac-bridge` |
| 68,412 | `gideon-renewal` |
| 87,065 | `almanac-last` |
| 784,065 | `parish-2` |
| 851,059,943 | `parish-3` |

No randomness is used.

## 4. The living population

**The rule.** Souls come only from living, corrupted people, one each, in the transaction that removes
them. **There is no harvest of the already deceased.**

**What a finished game commits for good:**

| Offering | Souls |
|---|---|
| Eight Sins to level IV, 8 × 180⁴ | 8,398,080,000 |
| The Eternal Sin, on top of them | 8,398,080,000 |
| **Compulsory total** | **16,796,160,000** |
| Bindings to the Goetia | recoverable, so not counted |

About 7.4 billion people were alive in 2015, with some 0.14 billion births a year. The total needs about
9.4 billion more people than there were: 67 years of births, if nobody else died. The flock is not
capped either, and measured games end with a reach of 10¹³ to 10²². **The numbers of the game and the
living population do not agree today.** Nothing has been capped or rebalanced, and no letter states a
figure that would expose it.

**Proposal, not implemented.** Two changes are needed, because the first alone is not enough.

1. *Lower the offerings.* Base 64 for 180 (`DEVOTION_LEVEL_BASE`), and the Eternal Sin at 8 × 64⁴.
   Level IV costs 16,777,216, the eight 134,217,728, the Eternal Sin as much again: **268,435,456**,
   or 3.6% of the living of 2015.
2. *Count the living.* A finite pool (7.4 billion, plus births by the calendar) from which generation
   draws and to which only birth adds, so flock and claimed together never exceed it.

Measured with change 1 alone, on a scratch copy of the sim:

| Profile | Now | Base 64 | Reach at the end, base 64 |
|---|---|---|---|
| 8 levels per descent | 27.3 h, 5 descents | 7.3 h, 5 | 3 × 10¹⁰ |
| 3 levels per descent | 9.4 h, 12 | 5.5 h, 12 | 6 × 10¹¹ |
| 1 level per descent | 12.7 h, 33 | 14.2 h, 33 | 2 × 10¹³ |
| 1 level, a third of the attention | 19.5 h, 33 | 13.2 h, 33 | 5 × 10¹⁹ |

So it shortens most games, a great deal for the patient, and still overshoots the living without change 2.
The slower single-level run is the weaker Sin skills, whose intensity follows Devotion. The effect of
change 2 on pacing has not been measured. The civilizational mark would have to come down to about 10⁸.

*Existing saves.* Levels are derived from Devotion, so no save loses anything: level I to III would rise in
some saves and level IV would stay. An unfinished game above the new Eternal Sin mark would find
Semet already named. A save whose reach already exceeds the living would need the pool to
start from a stated floor. No schema change for 1; an optional field for 2.

## 5. Save notes (up to schema v20)

- `state.calendar` (`at`, `carry`), required. `state.world` (`stageAt`, `departureSin`) and
  `state.wardAt`, omitted when empty.
- Inbox entries: `sentAt` required; `sentApprox`, `variant`, `vars`, `answeredOn` optional.
- v15 → v16 dates the save from its descents, spreads old mail between the known moments, keeps its words
  (`variant: 'v15'`) and starts with a full mail gap. Nothing is awarded and no delivered id comes again.
- v16 → v17 takes the retired emails and their timers out of the inbox, and pins the rewritten ones already
  delivered to their old words (`variant: 'v16'` or `'v16-<copy>'`).
- v17 → v18 pins the letters rewritten in ADR-047 in the same way (`'v17'` or `'v17-<copy>'`), gives the crisis
  copy of `almanac-fair` the id `almanac-fairground`, and seeds `state.playSeconds` from the surface days of the
  calendar. An archived copy may carry the `replies` it was sent with. `state.playSeconds` and
  `state.flagSmitten` are optional and omitted when zero or false.
- v19 → v20 pins the letters rewritten in ADR-048 (`'v19'` or `'v19-<copy>'`), renames `fausto-4` to
  `fausto-3-friend`, takes the retired `fausto-3` out, drops the timers of letters still on their way (they arm
  afresh by the new triggers), sets `flagFatherMad` where the Bishop's letter was held, renames `flagFraying`
  to `flagSmitten` and drops `world.mailGap`. An archived copy may also carry the sender it came from.

## 6. Adding or changing a letter

- New letter: a line in `EMAIL_DEFS` and its text in `strings.ts` or `strings.mail.ts`. The catalog test fails
  if a copy is missing or cannot be reached.
- Changed text: delivered mail shows the catalog's current text for its key. For more than a correction,
  add a new key (the superseded text goes to the archive under its old one), or archive the old text and pin
  delivered mail to it in a migration.
- Then `pnpm --filter @panvitium/shared test mail-sample -u`, and read what changed.
