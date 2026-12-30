# 07: World and Calendar

How time passes in *Panvitium* and how the world answers the player. Decisions: ADR-044 (calendar) and
ADR-045 (stages, correspondence, living souls). Letters: `05-email-content.md`. Dated examples of a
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

A game therefore ends between 2016 and 2026. Daniel, sixteen in 2015, can grow up; nobody dies of
old age. The script is a competent player, not a person: treat the hours as a floor.

## 2. The stages

The world's stage follows `totalSoulsObtained`, which only a rewarded death raises and nothing lowers.

| Stage | Reach | What it looks like from the desk |
|---|---|---|
| 0 local | 0 | Footbridges, squashes, a missing dog |
| 1 regional | 10,000 | Three counties share a night shift |
| 2 national | 100,000 | The statistics office writes to employers; an inquiry; an order that made it worse |
| 3 international | 1,000,000 | Osaka finds the same table; ships at anchor; the national average is withdrawn |
| 4 worldwide | 10,000,000 | Settlement between countries stops; rationing |
| 5 civilizational | 1,000,000,000 | An office that answers itself; the overseas post withdrawn; the last Almanac |

Stages are dated once (`world.stageAt`). They are internal: no letter gives the count or says that it
knows one. Stages and years are independent, so a careful player can spend years in stage 0, and the
copies are written for both.

Continuing threads: the Riverside Almanac (footbridge, heron, the Pelhams' squash: opening, fair, bridge,
last number), Gideon (float, insurer, warehouses; and Daniel, by the calendar alone), the Office
of National Returns (notice, correction, automatic reply), the seismic volunteers.

## 3. The scheduler

1. Nothing is sent while the gap runs: 6 minutes of live play after a lead or a newsletter, 12 after any
   other bulletin.
2. Then, of the bulletins whose span holds the present stage and whose conditions are met: the stage's **lead**;
   otherwise the one whose span **closes soonest**; otherwise the first in the table.
3. One per pass. An id already received, deleted or not, never comes again.
4. A lead sent to a player who saw none of the previous stage uses its *condensed* copy, with a
   sentence of retrospect. Stages passed over are not reported late.
5. At a descent up to **two** letters are dated inside the absence, about a third and three quarters of
   the way through, on working days. They are chosen from the world as it stood at departure, so nothing
   decided at the return is backdated. Letters to someone at home (Gideon's) wait. A quiet world sends none.
6. Once `almanac-last` is sent the Almanac is closed. The ward report then comes as a single sheet.

Story mail (`emails.ts`) neither waits for this nor resets it. No randomness is used.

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

## 5. Save notes (schema v16)

- `state.calendar` (`at`, `carry`), required. `state.world` (`stageAt`, `mailGap`, `departureSin`) and
  `state.wardAt`, omitted when empty.
- Inbox entries: `sentAt` required; `sentApprox`, `variant`, `vars`, `answeredOn` optional.
- v15 → v16 dates the save from its descents, spreads old mail between the known moments, keeps its words
  (`variant: 'v15'`) and starts with a full mail gap. The present stage is then explained by one
  condensed lead. Nothing is awarded and no delivered id comes again.

## 6. Adding or changing a letter

- New bulletin: a line in `BULLETIN_DEFS` and its copies in `strings.mail.ts`. The catalog test fails
  if a copy is missing or cannot be reached.
- Changed text: delivered mail shows the catalog's current text for its key. For more than a correction,
  add a new key.
- Then `pnpm --filter @panvitium/shared test mail-sample -u`, and read what changed.
