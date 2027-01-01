/**
 * Acolyte system tests (02 §10). Pins:
 *   - maxAcolytes = Ira's level (ADR-042): 0 at a fresh game, one more acolyte per level (Ira I at
 *     180 Ira Devotion ... four at Ira IV); Devotion offered to the other Sins grants none
 *   - autoRecruitAcolytes appends idle acolytes up to the target, and dismisses only the surplus a
 *     pre-ADR-042 save carries (highest ids first)
 *   - assignAcolyteToAction takes the LOWEST-id idle acolyte and starts its timer
 *   - unassignAcolyteFromAction takes the HIGHEST-id assigned (LIFO)
 *   - assignedCount accurately reflects current assignments
 *   - idleAcolyteCount counts only the acolytes on no action at all, whichever rites hold the rest
 *   - tick advances acolyte timers and resolves their action at acolyte efficiency
 *   - a non-toggle delegated task runs ONCE, then the acolyte retires to idle (no looping)
 *   - acolyte work does NOT occupy the player's actionQueue
 *   - Indagatio at 33% takes ~3× the player duration (1800/0.33 ≈ 5454 s)
 *   - Logos is delegatable except Imperium; Emptio is not (nor the retired Decimatio rites). Delegated cycles are
 *     FREE (no resource cost)
 *   - Acolytes reset to empty on Katabasis
 *   - acolyteEfficiencyMul defaults to 0.33
 */
import { describe, expect, it } from 'vitest';
import {
  ACTIONS,
  advanceAcolytes,
  assignAcolyteToAction,
  assignedCount,
  autoRecruitAcolytes,
  bn,
  commitKatabasis,
  computeModifiers,
  createInitialState,
  isAutoRepeatable,
  isDelegatable,
  makeRng,
  maxAcolytes,
  depositThesaurus,
  idleAcolyteCount,
  startAction,
  tick,
  unassignAcolyteFromAction,
  type GameState,
  type Sin,
} from './index.js';

function fresh(seed = 'acolyte', t = 0): GameState {
  return createInitialState(seed, t);
}

/** Set a single Sin to a given level (180^level cumulative Devotion). */
function setSin(s: GameState, sin: Sin, level: number): GameState {
  return { ...s, devotion: { ...s.devotion, [sin]: bn(180 ** level) } };
}

/** Set Ira's Devotion to `v` souls: Ira's level is the acolyte cap (ADR-042). */
function withIra(s: GameState, v: number): GameState {
  return { ...s, devotion: { ...s.devotion, ira: bn(v) } };
}

/** Fresh lifetime with Ira raised to level `n` (exactly `n` acolytes), then auto-recruited. */
function recruited(n = 1): GameState {
  return autoRecruitAcolytes(setSin(fresh(), 'ira', n));
}

/** Recruited + the Sin toggle level (Luxuria 1) that enables Logos delegation. */
function delegatable(n = 1): GameState {
  const s = recruited(n);
  return { ...s, devotion: { ...s.devotion, luxuria: bn(180) } };
}

describe('maxAcolytes — each level of Ira grants one acolyte (ADR-042)', () => {
  it('is 0 at a fresh game (Ira 0)', () => {
    expect(maxAcolytes(fresh())).toBe(0);
  });

  it("is exactly Ira's level: one acolyte per level, four at Ira IV", () => {
    for (let level = 0; level <= 4; level++) {
      expect(maxAcolytes(setSin(fresh(), 'ira', level))).toBe(level);
    }
  });

  it('does not advance until the next Ira level is reached (180^N Ira Devotion)', () => {
    expect(maxAcolytes(withIra(fresh(), 179))).toBe(0);
    expect(maxAcolytes(withIra(fresh(), 180))).toBe(1);
    expect(maxAcolytes(withIra(fresh(), 180 ** 2 - 1))).toBe(1);
    expect(maxAcolytes(withIra(fresh(), 180 ** 2))).toBe(2);
    expect(maxAcolytes(withIra(fresh(), 180 ** 3 - 1))).toBe(2);
  });

  it('lands on the level at the exact threshold despite break_infinity drift (180^4)', () => {
    // bn(180)^4 computes to 1049760000.0000002; the floored threshold still grants the fourth.
    expect(maxAcolytes(withIra(fresh(), 1_049_760_000))).toBe(4);
  });

  it('stops at four: Devotion past the Ira IV threshold grants no fifth acolyte', () => {
    expect(maxAcolytes(withIra(fresh(), 1e30))).toBe(4);
  });

  it('ignores Devotion offered to every other Sin', () => {
    let s = fresh();
    for (const sin of ['gula', 'luxuria', 'avaritia', 'tristitia', 'acedia'] as const) {
      s = setSin(s, sin, 4);
    }
    s = setSin(setSin(s, 'vanagloria', 4), 'superbia', 4);
    expect(maxAcolytes(s)).toBe(0);
    expect(maxAcolytes(setSin(s, 'ira', 2))).toBe(2);
  });
});

describe('autoRecruitAcolytes', () => {
  it('leaves a fresh game (Ira 0) with 0 acolytes', () => {
    const s = autoRecruitAcolytes(fresh());
    expect(s.lifetime.acolytes).toHaveLength(0);
  });

  it('recruits the first acolyte once Ira reaches level 1 (180 Devotion)', () => {
    const s = autoRecruitAcolytes(withIra(fresh(), 180));
    expect(s.lifetime.acolytes).toHaveLength(1);
    expect(s.lifetime.acolytes[0]!.assignedAction).toBeNull();
    expect(s.lifetime.acolytes[0]!.remainingSeconds).toBeNull();
  });

  it('appends one more when Ira reaches its next level (I → II)', () => {
    let s = autoRecruitAcolytes(setSin(fresh(), 'ira', 1)); // 1 acolyte
    s = setSin(s, 'ira', 2);
    s = autoRecruitAcolytes(s);
    expect(s.lifetime.acolytes).toHaveLength(2);
    expect(s.lifetime.acolytes[1]!.id).toBe(2); // sequential ids
  });

  it('does nothing when the count already meets the target', () => {
    const s = autoRecruitAcolytes(setSin(fresh(), 'ira', 1));
    const same = autoRecruitAcolytes(s);
    expect(same).toBe(s); // reference equality — no churn
  });

  it('dismisses a pre-ADR-042 surplus from the top (highest ids), keeping the rest as they were', () => {
    // A save from when the cap followed total Devotion: three acolytes, one of them delegated, but
    // only Ira I to back them.
    let s = setSin(fresh(), 'ira', 1);
    s = {
      ...s,
      lifetime: {
        ...s.lifetime,
        acolytes: [
          { id: 1, assignedAction: 'indagatio', remainingSeconds: 42 },
          { id: 2, assignedAction: 'indagatio', remainingSeconds: 7 },
          { id: 3, assignedAction: null, remainingSeconds: null },
        ],
      },
    };
    const after = autoRecruitAcolytes(s);
    expect(after.lifetime.acolytes).toEqual([
      { id: 1, assignedAction: 'indagatio', remainingSeconds: 42 },
    ]);
  });
});

describe('isDelegatable (toggle Sin-level gate)', () => {
  it('Indagatio is always delegatable; the Opera rites gate on the max Sin level (any Sin)', () => {
    expect(isDelegatable(fresh(), 'indagatio')).toBe(true);
    // Suggestion toggles at level 1.
    expect(isDelegatable(fresh(), 'suggestion')).toBe(false);
    expect(isDelegatable(setSin(fresh(), 'luxuria', 1), 'suggestion')).toBe(true);
    // Any Sin at the toggle level unlocks delegation, not just the rite's thematic Sin (player tuning):
    // Suggestion via Tristitia I, Logismoi via Gula II.
    expect(isDelegatable(setSin(fresh(), 'tristitia', 1), 'suggestion')).toBe(true);
    expect(isDelegatable(setSin(fresh(), 'gula', 2), 'logismoi')).toBe(true);
    // Logismoi toggles at Luxuria 2 (player tuning; was 3).
    expect(isDelegatable(setSin(fresh(), 'luxuria', 1), 'logismoi')).toBe(false);
    expect(isDelegatable(setSin(fresh(), 'luxuria', 2), 'logismoi')).toBe(true);
  });

  it('Imperium is never delegatable, though the player may still repeat it', () => {
    const s = setSin(recruited(), 'luxuria', 4);
    expect(isDelegatable(s, 'imperium')).toBe(false);
    expect(assignAcolyteToAction(s, 'imperium').ok).toBe(false);
    expect(isAutoRepeatable(s, 'imperium')).toBe(true);
  });

  it('the retired Decimatio rites are never delegatable (ADR-038)', () => {
    for (const id of ['caedes', 'pogrom', 'purgatio']) {
      expect(isDelegatable(setSin(fresh(), 'ira', 4), id)).toBe(false);
      expect(assignAcolyteToAction(setSin(recruited(), 'ira', 4), id).ok).toBe(false);
    }
  });

  it('Emptio is NOT delegatable (needs a per-target maleficium)', () => {
    expect(isDelegatable(setSin(fresh(), 'luxuria', 4), 'emptio')).toBe(false);
  });
});

describe('assignAcolyteToAction', () => {
  it('refuses non-delegatable actions', () => {
    const s = recruited();
    const r = assignAcolyteToAction(s, 'emptio');
    expect(r.ok).toBe(false);
  });

  it('refuses when no idle acolyte is available', () => {
    const s = assignAcolyteToAction(recruited(), 'indagatio');
    if (!s.ok) throw new Error('expected first assign to succeed');
    const r = assignAcolyteToAction(s.state, 'indagatio');
    expect(r.ok).toBe(false);
  });

  it('assigns the LOWEST-id idle acolyte and starts the timer at baseTime / acolyteEff', () => {
    let s = recruited(3); // 3 acolytes
    const r1 = assignAcolyteToAction(s, 'indagatio');
    if (!r1.ok) throw new Error('first assign failed');
    s = r1.state;
    // Indagatio baseTime is 1800; acolyte efficiency baseline 0.33 → ~5454 s.
    const indDur = ACTIONS.indagatio!.baseTimeSeconds;
    const eff = computeModifiers(s).acolyteEfficiencyMul;
    const expected = Math.max(1, indDur / eff);
    expect(s.lifetime.acolytes[0]!.assignedAction).toBe('indagatio');
    expect(s.lifetime.acolytes[0]!.remainingSeconds).toBeCloseTo(expected, 3);
    expect(s.lifetime.acolytes[1]!.assignedAction).toBeNull();
    // Player slot stays free; this is the whole point of delegation.
    expect(s.lifetime.actionQueue).toHaveLength(0);
  });

  it('a delegated acolyte does NOT block the player from running an action', () => {
    let s = recruited();
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign failed');
    s = r.state;
    // Player still able to start their own rite.
    s = { ...s, lifetime: { ...s.lifetime, influence: bn(50) } };
    const playerStart = startAction(s, 'suggestion');
    expect(playerStart.ok).toBe(true);
    if (!playerStart.ok) return;
    expect(playerStart.state.lifetime.actionQueue).toHaveLength(1);
    // Acolyte still working on its own channel.
    expect(playerStart.state.lifetime.acolytes[0]!.assignedAction).toBe('indagatio');
  });
});

describe('unassignAcolyteFromAction', () => {
  it('removes the LIFO acolyte (highest-id-assigned-to-this-action)', () => {
    let s = recruited(3); // 3 acolytes
    const r1 = assignAcolyteToAction(s, 'indagatio');
    if (!r1.ok) throw new Error('first assign');
    s = r1.state;
    const r2 = assignAcolyteToAction(s, 'indagatio');
    if (!r2.ok) throw new Error('second assign');
    s = r2.state;

    expect(s.lifetime.acolytes[0]!.assignedAction).toBe('indagatio');
    expect(s.lifetime.acolytes[1]!.assignedAction).toBe('indagatio');

    const un = unassignAcolyteFromAction(s, 'indagatio');
    if (!un.ok) throw new Error('unassign failed');
    expect(un.state.lifetime.acolytes[0]!.assignedAction).toBe('indagatio'); // first stays
    expect(un.state.lifetime.acolytes[1]!.assignedAction).toBeNull(); // second leaves
    expect(un.state.lifetime.acolytes[1]!.remainingSeconds).toBeNull();
  });

  it('refuses when nothing is assigned to the action', () => {
    const s = recruited();
    const r = unassignAcolyteFromAction(s, 'indagatio');
    expect(r.ok).toBe(false);
  });
});

describe('assignedCount', () => {
  it('counts acolytes assigned to a given action across the lifetime', () => {
    let s = recruited(3); // 3 acolytes
    expect(assignedCount(s, 'indagatio')).toBe(0);
    const r1 = assignAcolyteToAction(s, 'indagatio');
    if (!r1.ok) throw new Error('a1');
    s = r1.state;
    const r2 = assignAcolyteToAction(s, 'indagatio');
    if (!r2.ok) throw new Error('a2');
    s = r2.state;
    expect(assignedCount(s, 'indagatio')).toBe(2);
  });
});

describe('idleAcolyteCount', () => {
  it('leaves out acolytes assigned to ANY action, and reaches 0 exactly when assignment fails', () => {
    let s = recruited(3);
    expect(idleAcolyteCount(s)).toBe(3);
    for (const [i, actionId] of (['indagatio', 'suggestion', 'indagatio'] as const).entries()) {
      const r = assignAcolyteToAction(s, actionId);
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
      expect(idleAcolyteCount(s)).toBe(2 - i);
    }
    expect(assignAcolyteToAction(s, 'suggestion').ok).toBe(false);

    const back = unassignAcolyteFromAction(s, 'indagatio');
    if (!back.ok) throw new Error(back.reason);
    expect(idleAcolyteCount(back.state)).toBe(1);
  });
});

describe('advanceAcolytes — Indagatio (looping, one acolyte)', () => {
  it('idle acolytes are no-ops', () => {
    const s = recruited();
    const result = advanceAcolytes(s, 100, makeRng(0));
    expect(result.state).toBe(s);
    expect(result.events).toHaveLength(0);
  });

  it('decrements the timer by deltaSeconds without resolving early', () => {
    let s = recruited();
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    const before = s.lifetime.acolytes[0]!.remainingSeconds!;
    const after = advanceAcolytes(s, 100, makeRng(0));
    expect(after.events).toHaveLength(0);
    expect(after.state.lifetime.acolytes[0]!.remainingSeconds).toBeCloseTo(before - 100, 3);
  });

  it('resolves the action once the timer hits 0, then loops into the next cycle', () => {
    let s = recruited();
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    const dur = s.lifetime.acolytes[0]!.remainingSeconds!;
    // Advance just past one full cycle — it resolves once and immediately starts the next.
    const after = advanceAcolytes(s, dur + 1, makeRng(0));
    expect(after.events).toHaveLength(1);
    expect(after.events[0]!.actionId).toBe('indagatio');
    const a = after.state.lifetime.acolytes[0]!;
    expect(a.assignedAction).toBe('indagatio'); // still assigned — delegation loops
    // Mid-flight on the next cycle: a fresh timer counting down, not idle.
    expect(a.remainingSeconds).not.toBeNull();
    expect(a.remainingSeconds!).toBeCloseTo(dur - 1, 3);
  });

  it('catches up multiple cycles across a large delta (no retire)', () => {
    let s = recruited();
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    const dur = s.lifetime.acolytes[0]!.remainingSeconds!;
    // Three full cycles' worth of time resolves three tasks — the channel loops.
    const after = advanceAcolytes(s, dur * 3 + 1, makeRng(0));
    expect(after.events).toHaveLength(3);
    expect(after.events.every((e) => e.actionId === 'indagatio')).toBe(true);
    const a = after.state.lifetime.acolytes[0]!;
    expect(a.assignedAction).toBe('indagatio'); // still delegated
    expect(a.remainingSeconds).not.toBeNull();
  });
});

describe('tick — acolyte system end-to-end', () => {
  it('a fresh game (Ira 0) recruits no acolyte on tick', () => {
    const after = tick(fresh(), 0.1).state;
    expect(after.lifetime.acolytes).toHaveLength(0);
  });

  it('auto-recruits the first acolyte on tick once Ira reaches level 1', () => {
    const s = setSin(fresh(), 'ira', 1);
    expect(s.lifetime.acolytes).toHaveLength(0);
    const after = tick(s, 0.1).state;
    expect(after.lifetime.acolytes).toHaveLength(1);
  });

  it('a delegated Indagatio runs through tick to produce an outcome event over a long delta', () => {
    let s = recruited();
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    // One cycle plus a little — should yield exactly one acolyte event.
    const dur = s.lifetime.acolytes[0]!.remainingSeconds!;
    const result = tick(s, dur + 1);
    expect(result.events.some((e) => e.actionId === 'indagatio')).toBe(true);
  });
});

describe('Katabasis — the acolyte list resets but Ira (the cap) persists', () => {
  it('rebirth dismisses the retinue and recruits it anew, idle, to the persistent Ira cap', () => {
    let s = recruited(3); // Ira III → 3 acolytes
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    // Devotion carries across Katabasis, so Ira's level (the cap) is unchanged. The commit itself
    // seats all three, idle again: no tick runs before the player sees the Altar Room.
    const { state: after } = commitKatabasis(s);
    expect(after.lifetime.acolytes).toHaveLength(3);
    expect(after.lifetime.acolytes.every((a) => a.assignedAction === null)).toBe(true);
    expect(tick(after, 0.1).state.lifetime.acolytes).toHaveLength(3);
  });

  it('Ira levels gained in the descent are seated by the commit', () => {
    const before = recruited(1);
    const raised = {
      ...before,
      devotion: { ...before.devotion, ira: recruited(4).devotion.ira },
    };
    expect(commitKatabasis(raised).state.lifetime.acolytes).toHaveLength(4);
  });
});

describe('Modifiers — acolyteEfficiencyMul defaults to 0.33', () => {
  it('is exposed on the bundle and used by acolyte cycle duration', () => {
    expect(computeModifiers(fresh()).acolyteEfficiencyMul).toBeCloseTo(0.33, 6);
  });
});

// Smoke: a Thesaurus deposit and acolytes don't trip over each other (separate channels).
describe('thesaurus + acolytes — depositing never touches the player slot', () => {
  it('a deposit and an acolyte assignment coexist with no shared queue', () => {
    let s = recruited();
    s = {
      ...s,
      devotion: { ...s.devotion, avaritia: bn(180) },
      lifetime: { ...s.lifetime, gold: bn(2000) },
    };
    const deposited = depositThesaurus(s, 500);
    if (!deposited.ok) throw new Error('deposit failed');
    s = deposited.state;
    const r = assignAcolyteToAction(s, 'indagatio');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    expect(s.lifetime.hoard.toNumber()).toBe(500);
    expect(s.lifetime.acolytes[0]!.assignedAction).toBe('indagatio');
    expect(s.lifetime.actionQueue).toHaveLength(0); // player slot free
  });
});

function withInfluence(s: GameState, v: number): GameState {
  return { ...s, lifetime: { ...s.lifetime, influence: bn(v) } };
}
function withReprobates(s: GameState, n: number): GameState {
  return {
    ...s,
    lifetime: { ...s.lifetime, reprobates: n },
  };
}

describe('cost-outcome delegation (Logos)', () => {
  it('refuses to delegate a rite below its toggle Sin level', () => {
    // recruited() raises only Ira; at Ira I the max Sin level already reaches Suggestion's toggle
    // level (1), so Logismoi (toggle level 2) is the rite still out of reach.
    const r = assignAcolyteToAction(withInfluence(recruited(), 100), 'logismoi');
    expect(r.ok).toBe(false);
  });

  it('assigning Logos starts the first cycle for free (no influence spent)', () => {
    const s = withInfluence(delegatable(), 100);
    const r = assignAcolyteToAction(s, 'suggestion');
    if (!r.ok) throw new Error('assign logos failed');
    expect(r.state.lifetime.influence.toNumber()).toBe(100); // free — nothing paid at assign
    expect(r.state.lifetime.acolytes[0]!.assignedAction).toBe('suggestion');
    expect(r.state.lifetime.acolytes[0]!.remainingSeconds).toBe(
      ACTIONS.suggestion!.baseTimeSeconds,
    );
  });

  it('a delegated Logos rite resolves a cycle for free and stays assigned to loop', () => {
    let s = withReprobates(withInfluence(delegatable(), 100), 100);
    const cycle = ACTIONS.suggestion!.baseTimeSeconds; // cost-outcome duration is the base time
    const r = assignAcolyteToAction(s, 'suggestion');
    if (!r.ok) throw new Error('assign');
    s = r.state;
    expect(s.lifetime.influence.toNumber()).toBe(100); // nothing paid at assign
    // Exactly one cycle's worth of time: resolve once and loop straight into the next.
    const adv = advanceAcolytes(s, cycle, makeRng(11));
    expect(adv.events).toHaveLength(1);
    expect(adv.events[0]!.actionId).toBe('suggestion');
    expect(adv.state.lifetime.influence.toNumber()).toBe(100); // free — influence untouched
    expect(adv.state.lifetime.acolytes[0]!.assignedAction).toBe('suggestion'); // still delegated
    expect(adv.state.lifetime.actionQueue).toHaveLength(0); // delegated channel, not the player slot

    // Another full cycle resolves again, still free — the loop continues.
    const adv2 = advanceAcolytes(adv.state, cycle, makeRng(13));
    expect(adv2.events).toHaveLength(1);
    expect(adv2.state.lifetime.influence.toNumber()).toBe(100); // still free
    expect(adv2.state.lifetime.acolytes[0]!.assignedAction).toBe('suggestion');
  });

  it('an acolyte assigned while broke still works — delegated actions cost nothing', () => {
    let s = withReprobates(withInfluence(delegatable(), 0), 100);
    const r = assignAcolyteToAction(s, 'suggestion');
    if (!r.ok) throw new Error('assign should succeed even while broke');
    s = r.state;
    expect(s.lifetime.acolytes[0]!.assignedAction).toBe('suggestion');
    // The first cycle started immediately — never stalled on the empty purse.
    expect(s.lifetime.acolytes[0]!.remainingSeconds).toBe(ACTIONS.suggestion!.baseTimeSeconds);
    expect(s.lifetime.influence.toNumber()).toBe(0);
    // A broke acolyte resolves its cycle for free.
    const adv = advanceAcolytes(s, ACTIONS.suggestion!.baseTimeSeconds, makeRng(12));
    expect(adv.events).toHaveLength(1);
    expect(adv.state.lifetime.influence.toNumber()).toBe(0); // nothing spent
    expect(adv.state.lifetime.acolytes[0]!.assignedAction).toBe('suggestion'); // still delegated
  });

  it('a broke Logos acolyte does not occupy the player action slot', () => {
    const s = withInfluence(delegatable(), 0);
    const r = assignAcolyteToAction(s, 'suggestion');
    if (!r.ok) throw new Error('assign');
    expect(r.state.lifetime.actionQueue).toHaveLength(0);
  });
});
