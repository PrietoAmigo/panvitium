/**
 * How far the protagonist's work has reached, and what the world can have noticed of it (ADR-045).
 *
 * The measure is `totalSoulsObtained`: the running count of corrupted people who died into a soul.
 * Every site that raises it (`mintSouls`) does so in the same transaction that removes those people
 * from the living flock, one for one, and with the number actually removed. Nothing else touches it:
 * spending, offering, binding, unbinding and descending leave it alone. So it already is the
 * cumulative measure the story needs, and no second counter is kept.
 *
 * It is an editorial scale, never a figure to print. A stage says what kind of evidence can exist
 * (a county short of nurses, a national table, a foreign hospital). No letter quotes the count, and
 * no letter, obituary or stage ever feeds back into souls.
 */
import { add, bn, floor, gte } from './bignum.js';
import { civilDaysBetween, type CivilMs } from './calendar.js';
import { sinLevel } from './progression.js';
import { SINS, type GameState, type Sin } from './state.js';

/** The editorial stages, in order: 0 local, 1 regional, 2 national, 3 international, 4 worldwide, 5 civilizational. */
export type WorldStage = 0 | 1 | 2 | 3 | 4 | 5;

export const WORLD_STAGE_NAMES = [
  'local',
  'regional',
  'national',
  'international',
  'worldwide',
  'civilizational',
] as const;

/**
 * Reach at which each stage begins (index = stage). The brief's opening bands were 10k / 1M / 10M /
 * 100M / 1B. Measured over completed runs, regional then lasted 6 to 14 hours of play while national
 * to civilizational went by in one or two, and worldwide sometimes in minutes. The three
 * middle thresholds therefore sit one decade lower, which gives the national phase several descents
 * of its own. See `docs/07-world-and-calendar.md`.
 */
export const WORLD_STAGE_REACH: readonly number[] = [0, 1e4, 1e5, 1e6, 1e7, 1e9];

/** The persisted record of the world's reaction. Dates are fictional (civil ms). */
export interface WorldState {
  /** The date each stage was first reached, index = stage (index 0, local life, has no entry). */
  readonly stageAt: Readonly<Record<number, CivilMs>>;
  /** Seconds of live play until the next background letter may be delivered. */
  readonly mailGap: number;
  /**
   * The prominent Sin as the protagonist went below, held while the descent lasts: what is offered at
   * the allocation menu cannot already have shaped the news of the absence. Absent outside a descent.
   */
  readonly departureSin?: Sin;
}

/** The current stage. Monotonic, because the measure is. */
export function worldStage(state: GameState): WorldStage {
  // Souls are whole; the half absorbs break_infinity's last-digit drift so a stage never opens late.
  const reach = floor(add(state.totalSoulsObtained, 0.5));
  let stage = 0;
  for (let i = 1; i < WORLD_STAGE_REACH.length; i += 1) {
    if (gte(reach, bn(WORLD_STAGE_REACH[i] as number))) stage = i;
  }
  return stage as WorldStage;
}

/** Record the date of every stage newly reached (the same reference when none is). */
export function recordWorldStages(state: GameState): GameState {
  const stage = worldStage(state);
  if (stage === 0 || state.world.stageAt[stage] !== undefined) return state;
  const stageAt: Record<number, CivilMs> = { ...state.world.stageAt };
  for (let i = 1; i <= stage; i += 1) stageAt[i] ??= state.calendar.at;
  return { ...state, world: { ...state.world, stageAt } };
}

/** Fictional days since `stage` was reached, or -1 if it has not been. */
export function daysSinceStage(state: GameState, stage: WorldStage): number {
  const at = state.world.stageAt[stage];
  return at === undefined ? -1 : civilDaysBetween(at, state.calendar.at);
}

/**
 * The Sin that gives this playthrough's crisis its character, from Devotion as it stands: the one at
 * the highest level. Two at that level: the one with more Devotion, and on an exact tie the earlier
 * in `SINS`. Three or more, or none above level 0: no Sin stands out, and the neutral copy is used.
 * During a descent it is the answer as of departure.
 */
export function prominentSin(state: GameState): Sin | null {
  if (state.inKatabasis === true) return state.world.departureSin ?? null;
  const top = Math.max(...SINS.map((s) => sinLevel(state.devotion[s])));
  if (top === 0) return null;
  const leaders = SINS.filter((s) => sinLevel(state.devotion[s]) === top);
  const [first, second] = leaders;
  if (first === undefined || leaders.length > 2) return null;
  if (second === undefined || gte(state.devotion[first], state.devotion[second])) return first;
  return second;
}
