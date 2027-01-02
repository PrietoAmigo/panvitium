/**
 * Incoming-call buff engine (docs/PANVITIUM-CALLS-IN.md): applying a chosen option's effects, the
 * timed-buff decay, and the per-field aggregation the modifier bundle reads. Also pins the wiring
 * into `computeModifiers`, the tick decay, and the offline Desidia grant (the re-homed
 * `doing-nothing` buff, ADR-034).
 */
import { describe, it, expect } from 'vitest';
import {
  applyCallEffects,
  advanceCallBuffs,
  callBuffMultipliers,
  commitKatabasis,
  computeModifiers,
  grantDesidiaForOffline,
  markCallAnswered,
  DESIDIA_PER_SECOND,
  tick,
  createInitialState,
  bn,
  type GameState,
  type CallInEffect,
} from './index.js';

/** A fresh state with some gold and reprobates so the one-shot effects have something to bite. */
function stateWith(over: Partial<GameState['lifetime']> = {}): GameState {
  const fresh = createInitialState('seed', 0);
  return { ...fresh, lifetime: { ...fresh.lifetime, gold: bn(1000), reprobates: 100, ...over } };
}

describe('applyCallEffects — one-shot effects', () => {
  it('spendGoldPct deducts the fraction of current gold', () => {
    const s = applyCallEffects(stateWith(), [{ kind: 'spendGoldPct', pct: 33 }]);
    expect(s.lifetime.gold.toNumber()).toBeCloseTo(670, 6); // 1000 × (1 − 0.33)
  });

  it('spendGoldPct takes the same fraction of the reserve, with no surrender charge', () => {
    const s = applyCallEffects(stateWith({ hoard: bn(20_000) }), [
      { kind: 'spendGoldPct', pct: 50 },
    ]);
    expect(s.lifetime.gold.toNumber()).toBeCloseTo(500, 6); // 1000 × (1 − 0.5)
    expect(s.lifetime.hoard.toNumber()).toBeCloseTo(10_000, 6); // 20,000 × (1 − 0.5), all lost
  });

  it('spendGoldPct at 100% empties both gold and the reserve', () => {
    const s = applyCallEffects(stateWith({ hoard: bn(20_000) }), [
      { kind: 'spendGoldPct', pct: 100 },
    ]);
    expect(s.lifetime.gold.toNumber()).toBe(0);
    expect(s.lifetime.hoard.toNumber()).toBe(0);
  });

  it('killReprobatesPct culls the fraction AND mints one soul per death', () => {
    const s = applyCallEffects(stateWith(), [{ kind: 'killReprobatesPct', pct: 10 }]);
    expect(s.lifetime.reprobates).toBe(90);
    expect(s.souls.toNumber()).toBe(10); // a cull yields souls, one for one
    expect(s.totalSoulsObtained.toNumber()).toBe(10);
  });

  it('loseReprobatesPct removes the fraction but mints NO souls (lost, not culled)', () => {
    const s = applyCallEffects(stateWith(), [{ kind: 'loseReprobatesPct', pct: 10 }]);
    expect(s.lifetime.reprobates).toBe(90);
    expect(s.souls.toNumber()).toBe(0);
  });

  it('permanentMul raises the lifetime maxInfluence cap', () => {
    const before = stateWith();
    const s = applyCallEffects(before, [
      { kind: 'permanentMul', field: 'maxInfluence', factor: 1.1 },
    ]);
    expect(s.lifetime.maxInfluence.toNumber()).toBeCloseTo(
      before.lifetime.maxInfluence.toNumber() * 1.1,
      6,
    );
  });

  it('applies multiple effects in order (a tradeoff: buff + cost)', () => {
    const s = applyCallEffects(stateWith(), [
      { kind: 'timedMul', field: 'goldGainMul', factor: 2, durationSec: 3600 },
      { kind: 'loseReprobatesPct', pct: 10 },
    ]);
    expect(s.lifetime.callBuffs).toHaveLength(1);
    expect(s.lifetime.reprobates).toBe(90);
    expect(s.souls.toNumber()).toBe(0); // "lose", not "kill"
  });
});

describe('applyCallEffects — timed buffs', () => {
  it('appends a timedMul to lifetime.callBuffs with its full duration', () => {
    const s = applyCallEffects(stateWith(), [
      { kind: 'timedMul', field: 'reprobateGenMul', factor: 1.33, durationSec: 3600 },
    ]);
    expect(s.lifetime.callBuffs).toEqual([
      { field: 'reprobateGenMul', factor: 1.33, remainingSeconds: 3600, durationSec: 3600 },
    ]);
  });

  it('tags every timed buff of one answer with the call it came from', () => {
    const s = applyCallEffects(
      stateWith(),
      [
        { kind: 'timedMul', field: 'influenceRegenRate', factor: 2, durationSec: 3600 },
        { kind: 'timedMul', field: 'reprobateGenMul', factor: 0.5, durationSec: 3600 },
        { kind: 'spendGoldPct', pct: 50 },
      ],
      'social-platform',
    );
    expect(s.lifetime.callBuffs).toEqual([
      {
        field: 'influenceRegenRate',
        factor: 2,
        remainingSeconds: 3600,
        durationSec: 3600,
        sourceId: 'social-platform',
      },
      {
        field: 'reprobateGenMul',
        factor: 0.5,
        remainingSeconds: 3600,
        durationSec: 3600,
        sourceId: 'social-platform',
      },
    ]);
    expect(s.lifetime.gold.toNumber()).toBeCloseTo(500, 6); // the one-shot cost still applies
  });

  it('never stores a dead buff (inert factor or non-positive duration)', () => {
    const inert: CallInEffect[] = [
      { kind: 'timedMul', field: 'goldGainMul', factor: 1, durationSec: 3600 },
      { kind: 'timedMul', field: 'goldGainMul', factor: 2, durationSec: 0 },
    ];
    expect(applyCallEffects(stateWith(), inert).lifetime.callBuffs).toEqual([]);
  });
});

describe('callBuffMultipliers', () => {
  it('is neutral (all 1) with no active buffs', () => {
    const m = callBuffMultipliers(stateWith());
    expect(m.goldRateMul).toBe(1);
    expect(m.influenceRateMul).toBe(1);
    expect(m.desidiaGainMul).toBe(1);
  });

  it('folds influence gain AND regen onto the one influence rate (multiplicatively)', () => {
    const s = stateWith({
      callBuffs: [
        { field: 'influenceGainMul', factor: 1.33, remainingSeconds: 100 },
        { field: 'influenceRegenRate', factor: 2, remainingSeconds: 100 },
      ],
    });
    expect(callBuffMultipliers(s).influenceRateMul).toBeCloseTo(1.33 * 2, 9);
  });

  it('ignores an expired buff (remaining ≤ 0)', () => {
    const s = stateWith({
      callBuffs: [{ field: 'goldGainMul', factor: 5, remainingSeconds: 0 }],
    });
    expect(callBuffMultipliers(s).goldRateMul).toBe(1);
  });
});

describe('advanceCallBuffs', () => {
  it('decrements every buff timer by the delta', () => {
    const s = stateWith({
      callBuffs: [{ field: 'goldGainMul', factor: 2, remainingSeconds: 100 }],
    });
    expect(advanceCallBuffs(s, 25).lifetime.callBuffs[0]!.remainingSeconds).toBe(75);
  });

  it('drops a buff once its timer runs out', () => {
    const s = stateWith({
      callBuffs: [
        { field: 'goldGainMul', factor: 2, remainingSeconds: 3 },
        { field: 'reprobateGenMul', factor: 2, remainingSeconds: 100 },
      ],
    });
    const after = advanceCallBuffs(s, 5).lifetime.callBuffs;
    expect(after).toHaveLength(1);
    expect(after[0]!.field).toBe('reprobateGenMul');
  });

  it('keeps the source tag and full duration as the timer decays', () => {
    const s = stateWith({
      callBuffs: [
        {
          field: 'reprobateGenMul',
          factor: 2,
          remainingSeconds: 100,
          durationSec: 3600,
          sourceId: 'the-shipment',
        },
      ],
    });
    expect(advanceCallBuffs(s, 25).lifetime.callBuffs).toEqual([
      {
        field: 'reprobateGenMul',
        factor: 2,
        remainingSeconds: 75,
        durationSec: 3600,
        sourceId: 'the-shipment',
      },
    ]);
  });
});

describe('computeModifiers integration', () => {
  it('a goldGainMul buff doubles the gold rate versus no buff', () => {
    const base = computeModifiers(stateWith()).goldRateMul;
    const buffed = computeModifiers(
      stateWith({ callBuffs: [{ field: 'goldGainMul', factor: 2, remainingSeconds: 100 }] }),
    ).goldRateMul;
    expect(buffed).toBeCloseTo(base * 2, 9);
  });

  it('a playerEfficiencyMul buff lifts the player efficiency', () => {
    const base = computeModifiers(stateWith()).playerEfficiencyMul;
    const buffed = computeModifiers(
      stateWith({
        callBuffs: [{ field: 'playerEfficiencyMul', factor: 1.33, remainingSeconds: 100 }],
      }),
    ).playerEfficiencyMul;
    expect(buffed).toBeCloseTo(base * 1.33, 9);
  });
});

describe('tick decay', () => {
  it('decays an active buff by the tick delta and keeps it while it lasts', () => {
    const s = stateWith({
      callBuffs: [{ field: 'goldGainMul', factor: 2, remainingSeconds: 3600 }],
    });
    const after = tick(s, 5).state.lifetime.callBuffs;
    expect(after).toHaveLength(1);
    expect(after[0]!.remainingSeconds).toBeCloseTo(3595, 6);
  });

  it('drops a buff on the tick it expires', () => {
    const s = stateWith({
      callBuffs: [{ field: 'goldGainMul', factor: 2, remainingSeconds: 3 }],
    });
    expect(tick(s, 5).state.lifetime.callBuffs).toEqual([]);
  });
});

describe('Desidia generation (re-homed doing-nothing buff, ADR-034)', () => {
  it('a desidiaGainMul buff multiplies the offline Desidia grant', () => {
    const plain = grantDesidiaForOffline(stateWith(), 600);
    const buffed = grantDesidiaForOffline(
      stateWith({ callBuffs: [{ field: 'desidiaGainMul', factor: 3, remainingSeconds: 100 }] }),
      600,
    );
    expect(plain.desidia).toBeCloseTo(DESIDIA_PER_SECOND * 600, 9);
    expect(buffed.desidia).toBeCloseTo(DESIDIA_PER_SECOND * 600 * 3, 9);
  });

  it.each(['blob', 'morpheus'])('multiplies the Desidia %s generates in play', (id) => {
    const over = { invocations: { [id]: 1 }, reprobates: 1000 };
    const buff = { field: 'desidiaGainMul', factor: 3, remainingSeconds: 100 } as const;
    const gained = (s: GameState): number => tick(s, 1).state.desidia - s.desidia;
    const plain = gained(stateWith(over));
    expect(plain).toBeGreaterThan(0);
    expect(gained(stateWith({ ...over, callBuffs: [buff] }))).toBeCloseTo(plain * 3, 9);
  });

  it('generates nothing in play without an invocation to lift', () => {
    const buff = { field: 'desidiaGainMul', factor: 3, remainingSeconds: 100 } as const;
    expect(tick(stateWith({ callBuffs: [buff] }), 1).state.desidia).toBe(0);
  });
});

describe('applyCallEffects — the setFlag story effect', () => {
  const imperium: CallInEffect[] = [{ kind: 'setFlag', flag: 'flagMarenDead' }];

  it('sets the permanent flag, touching nothing else (no RNG, no resources)', () => {
    const base = stateWith();
    const next = applyCallEffects(base, imperium, 'the-ward');
    expect(next.flagMarenDead).toBe(true);
    expect(base.flagMarenDead).toBeUndefined();
    expect(next.rngState).toBe(base.rngState);
    expect(next.lifetime).toBe(base.lifetime);
    expect(next.souls).toBe(base.souls);
  });

  it('is idempotent and survives Katabasis', () => {
    const once = applyCallEffects(stateWith(), imperium);
    expect(applyCallEffects(once, imperium)).toBe(once);
    expect(commitKatabasis(once).state.flagMarenDead).toBe(true);
  });
});

describe('markCallAnswered — the permanent answered-calls record', () => {
  it('appends the id in answer order, leaving the input untouched (pure)', () => {
    const base = createInitialState('seed', 0);
    expect(base.callsAnswered).toBeUndefined();
    const one = markCallAnswered(base, 'succubus');
    expect(one.callsAnswered).toEqual(['succubus']);
    expect(base.callsAnswered).toBeUndefined();
    expect(markCallAnswered(one, 'the-ward').callsAnswered).toEqual(['succubus', 'the-ward']);
  });

  it('is idempotent: an already-answered call returns the same state', () => {
    const once = markCallAnswered(createInitialState('seed', 0), 'succubus');
    expect(markCallAnswered(once, 'succubus')).toBe(once);
  });

  it('draws no RNG (the seeded stream is untouched)', () => {
    const base = createInitialState('seed', 0);
    expect(markCallAnswered(base, 'succubus').rngState).toBe(base.rngState);
  });

  it('survives Katabasis (an answered once-only call never rings in a later lifetime)', () => {
    const answered = markCallAnswered(createInitialState('seed', 0), 'succubus');
    expect(commitKatabasis(answered).state.callsAnswered).toEqual(['succubus']);
  });
});
