/** The world's stages (ADR-045): the measure behind them, and the soul accounting it rests on. */
import { describe, expect, it } from 'vitest';
import { add, bn, eq, sub } from './bignum.js';
import { applyCallEffects } from './callBuffs.js';
import { applyReprobateDynamics } from './dynamics.js';
import { answerEmail } from './emails.js';
import {
  bindSigil,
  commitKatabasis,
  enterKatabasis,
  offerDevotion,
  unbindAllSigils,
} from './katabasis.js';
import { loseReprobatesFraction, removeReprobates } from './population.js';
import { devotionForLevel } from './progression.js';
import { createInitialState, SINS, type GameState, type Sin } from './state.js';
import { tick } from './tick.js';
import {
  daysSinceStage,
  prominentSin,
  recordWorldStages,
  WORLD_STAGE_REACH,
  worldStage,
} from './world.js';

const reaching = (n: number, s = createInitialState('s', 0)): GameState => ({
  ...s,
  totalSoulsObtained: bn(n),
});
const flock = (n: number, s = createInitialState('s', 0)): GameState => ({
  ...s,
  lifetime: { ...s.lifetime, reprobates: n },
});
const devoted = (levels: Partial<Record<Sin, number>>): GameState => {
  const s = createInitialState('s', 0);
  const devotion = { ...s.devotion };
  for (const sin of SINS) devotion[sin] = bn(devotionForLevel(levels[sin] ?? 0));
  if (Object.keys(levels).length === 0) for (const sin of SINS) devotion[sin] = bn(0);
  return { ...s, devotion };
};

describe('world stages', () => {
  it.each(WORLD_STAGE_REACH.slice(1).map((reach, i) => [i + 1, reach] as const))(
    'opens stage %i exactly at %i',
    (stage, reach) => {
      expect(worldStage(reaching(reach - 1))).toBe(stage - 1);
      expect(worldStage(reaching(reach))).toBe(stage);
      expect(worldStage(reaching(reach + 1))).toBe(stage);
    },
  );

  it('takes numbers past the last threshold', () => {
    expect(worldStage({ ...reaching(0), totalSoulsObtained: bn('1e300') })).toBe(5);
  });

  it('dates each stage once, and every stage a single update passed', () => {
    const jumped = recordWorldStages(reaching(2e6));
    expect(Object.keys(jumped.world.stageAt)).toEqual(['1', '2', '3']);
    expect(recordWorldStages(jumped)).toBe(jumped);
    const later = tick(jumped, 3600 * 48).state;
    expect(later.world.stageAt[3]).toBe(jumped.calendar.at);
    expect(daysSinceStage(later, 3)).toBe(48);
    expect(daysSinceStage(later, 4)).toBe(-1);
  });

  it('is not lowered by spending, binding, unbinding or descending, nor raised by them', () => {
    let s: GameState = { ...reaching(1e6), souls: bn(1e6) };
    s = enterKatabasis(s);
    s = offerDevotion(s, 'ira', 5e5);
    s = bindSigil(s, 48, 4e5);
    s = unbindAllSigils(s);
    s = commitKatabasis(s, 0).state;
    expect(eq(s.totalSoulsObtained, 1e6)).toBe(true);
    expect(worldStage(s)).toBe(3);
  });
});

describe('the prominent Sin', () => {
  it('is the one at the highest level', () => {
    expect(prominentSin(devoted({ ira: 2, gula: 1, acedia: 1 }))).toBe('ira');
    expect(prominentSin(devoted({ tristitia: 1 }))).toBe('tristitia');
  });

  it('breaks a pair by Devotion, then by the order of the Sins, and a crowd not at all', () => {
    const pair = devoted({ ira: 2, acedia: 2 });
    expect(prominentSin(pair)).toBe(SINS.find((s) => s === 'ira' || s === 'acedia'));
    const ahead = { ...pair, devotion: { ...pair.devotion, acedia: add(pair.devotion.acedia, 5) } };
    expect(prominentSin(ahead)).toBe('acedia');
    expect(prominentSin(devoted({ ira: 2, acedia: 2, gula: 2 }))).toBeNull();
    expect(prominentSin(devoted({}))).toBeNull();
  });

  it('stays what it was at departure while the allocation menu is open', () => {
    let s = enterKatabasis({ ...devoted({ ira: 1 }), souls: bn(1e9) });
    s = offerDevotion(s, 'superbia', 1e6);
    expect(prominentSin(s)).toBe('ira');
    expect(prominentSin(commitKatabasis(s, 0).state)).toBe('superbia');
  });
});

describe('one living person, one soul', () => {
  /** What a cull claimed: the souls it minted, on both counters, against the people it removed. */
  const claimed = (before: GameState, after: GameState) => ({
    souls: sub(after.souls, before.souls).toNumber() + 0,
    reach: sub(after.totalSoulsObtained, before.totalSoulsObtained).toNumber() + 0,
    removed: before.lifetime.reprobates - after.lifetime.reprobates,
  });

  it('claims nobody when nobody is there', () => {
    const empty = flock(0);
    const killed = applyCallEffects(empty, [{ kind: 'killReprobatesPct', pct: 100 }]);
    expect(claimed(empty, killed)).toEqual({ souls: 0, reach: 0, removed: 0 });
  });

  it('claims only those present when more are asked for', () => {
    expect(removeReprobates(flock(7), 100).removed).toBe(7);
    expect(removeReprobates(removeReprobates(flock(7), 100).state, 100).removed).toBe(0);
    const three = flock(3);
    // A pool of deaths owed far beyond the living: three people, three souls, and no more later.
    const owed = { ...three, lifetime: { ...three.lifetime, murderPool: 500, suicidePool: 500 } };
    const after = applyReprobateDynamics(owed, 0.001);
    expect(claimed(owed, after)).toEqual({ souls: 3, reach: 3, removed: 3 });
    expect(claimed(after, applyReprobateDynamics(after, 0.001)).souls).toBe(0);
  });

  it('claims a qualifying cull once, in the update that removes it', () => {
    const s = flock(200);
    const killed = applyCallEffects(s, [{ kind: 'killReprobatesPct', pct: 25 }]);
    expect(claimed(s, killed)).toEqual({ souls: 50, reach: 50, removed: 50 });
  });

  it('claims nothing for a loss that never paid', () => {
    const s = flock(200);
    const lost = applyCallEffects(s, [{ kind: 'loseReprobatesPct', pct: 25 }]);
    expect(claimed(s, lost)).toEqual({ souls: 0, reach: 0, removed: 50 });
    expect(eq(loseReprobatesFraction(s, 0.5).state.souls, 0)).toBe(true);
  });

  it('claims nothing for Reuben, Maren Holt or Father Stahl', () => {
    const base = createInitialState('s', 0);
    const mail = { id: 'reuben-2', receivedAt: 0, readAt: null, sentAt: base.calendar.at };
    const written: GameState = { ...base, lifetime: { ...base.lifetime, inbox: [mail] } };
    const met = answerEmail(written, 'reuben-2', 1, 0);
    expect(met.flagReubenDead).toBe(true);
    const ward = applyCallEffects(met, [{ kind: 'setFlag', flag: 'flagMarenDead' }]);
    expect(ward.flagMarenDead).toBe(true);
    expect(eq(ward.souls, 0) && eq(ward.totalSoulsObtained, 0)).toBe(true);
    // The date of the night is kept, and setting the flag again cannot move it.
    const later = tick(ward, 3600).state;
    expect(ward.wardAt).toBe(ward.calendar.at);
    expect(applyCallEffects(later, [{ kind: 'setFlag', flag: 'flagMarenDead' }]).wardAt).toBe(
      ward.wardAt,
    );
  });
});
