import { describe, it, expect } from 'vitest';
import { bn } from './bignum.js';
import { createInitialState, SINS, type GameState } from './state.js';
import { devotionForLevel } from './progression.js';
import {
  deliverEmails,
  unreadCount,
  markEmailRead,
  markAllEmailsRead,
  answerEmail,
  deleteEmail,
  emailReplyClosed,
  applyEmailReplyEffect,
  totalSinLevel,
} from './emails.js';
import { computeModifiers } from './modifiers.js';
import { placeCall } from './phone.js';

const MIN = 60_000; // one minute in ms

/** A state with every Cardinal Sin pushed to exactly level `n` (each via its Devotion threshold). */
function withAllSins(base: GameState, n: number): GameState {
  const devotion = { ...base.devotion };
  for (const s of SINS) devotion[s] = devotionForLevel(n);
  return { ...base, devotion };
}

describe('emails — immediate triggers', () => {
  it('delivers a soul-threshold parish bulletin once the tally is reached, and never twice', () => {
    const base = createInitialState('seed', 0);
    const rich: GameState = { ...base, totalSoulsObtained: bn(2e6) };
    const r1 = deliverEmails(rich, 1000);
    expect(r1.delivered).toContain('parish-1');
    expect(r1.state.lifetime.inbox.map((e) => e.id)).toContain('parish-1');
    // Already in the inbox → dedup keeps it from re-delivering (same reference when nothing else fires).
    const r2 = deliverEmails(r1.state, 2000);
    expect(r2.delivered).not.toContain('parish-1');
  });

  it('routes Father Stahl by the flagFatherMad branch', () => {
    const base = createInitialState('seed', 0);
    // All sins level 3, priest NOT mad → Stahl #1 fires.
    const sane = withAllSins(base, 3);
    expect(deliverEmails(sane, 1).delivered).toContain('fr-stahl-1');
    // All sins only level 2, priest NOT mad → Stahl #1 does NOT fire yet.
    const low = withAllSins(base, 2);
    expect(deliverEmails(low, 1).delivered).not.toContain('fr-stahl-1');
    // …but at level 2 WITH the priest mad, the early branch fires.
    const lowMad: GameState = { ...low, flagFatherMad: true };
    expect(deliverEmails(lowMad, 1).delivered).toContain('fr-stahl-1');
  });

  it('gates the Bishop on an un-maddened priest', () => {
    const base = withAllSins(createInitialState('seed', 0), 2);
    expect(deliverEmails(base, 1).delivered).toContain('bishop-crane');
    const mad: GameState = { ...base, flagFatherMad: true };
    expect(deliverEmails(mad, 1).delivered).not.toContain('bishop-crane');
  });
});

describe('emails — timed triggers', () => {
  it('arms on first eligibility and fires only after the delay elapses', () => {
    const base = createInitialState('seed', 1_000_000);
    // Father Tom #2 fires on Avaritia level 2 — but it is immediate, so use a TIMED one: gideon-1
    // arms at katabasisCount >= 1 and fires 2 minutes later.
    const returned: GameState = { ...base, katabasisCount: 1 };
    const armed = deliverEmails(returned, 1_000_000);
    // Armed this tick, not yet delivered.
    expect(armed.delivered).not.toContain('gideon-1');
    expect(armed.state.lifetime.emailArmedAt['gideon-1']).toBe(1_000_000);
    // Still too early one minute on.
    const early = deliverEmails(armed.state, 1_000_000 + 1 * MIN);
    expect(early.delivered).not.toContain('gideon-1');
    // Past the 2-minute delay → delivered.
    const late = deliverEmails(armed.state, 1_000_000 + 3 * MIN);
    expect(late.delivered).toContain('gideon-1');
  });

  it('re-checks the fire gate at delivery (Gideon #3 only if Plutus is still active)', () => {
    const base = createInitialState('seed', 0);
    const withPlutus: GameState = {
      ...base,
      lifetime: { ...base.lifetime, invocations: { plutus: 1 } },
    };
    const armed = deliverEmails(withPlutus, 0); // arms gideon-3
    expect(armed.state.lifetime.emailArmedAt['gideon-3']).toBe(0);
    // Plutus dispelled before the 5-minute mark → the gate fails, no delivery.
    const dispelled: GameState = {
      ...armed.state,
      lifetime: { ...armed.state.lifetime, invocations: {} },
    };
    expect(deliverEmails(dispelled, 6 * MIN).delivered).not.toContain('gideon-3');
    // Still active at the mark → delivered.
    expect(deliverEmails(armed.state, 6 * MIN).delivered).toContain('gideon-3');
  });
});

describe("emails — Reuben's final warning", () => {
  /** Total Sin level 21, the gate of his third letter: well short of the old 28. */
  function atThird(): GameState {
    const s = withAllSins(createInitialState('seed', 0), 2); // 16
    const devotion = { ...s.devotion };
    for (const sin of SINS.slice(0, 5)) devotion[sin] = devotionForLevel(3);
    return { ...s, devotion };
  }

  /** His third letter received, with `souls` ever taken. */
  function afterThird(souls: number): GameState {
    const third = deliverEmails(deliverEmails(atThird(), 0).state, 39 * MIN);
    expect(third.delivered).toContain('reuben-3');
    return { ...third.state, totalSoulsObtained: bn(souls) };
  }

  it('comes 39 minutes after a billion souls, with no Sin level of its own', () => {
    expect(totalSinLevel(atThird())).toBe(21);
    const short = deliverEmails(afterThird(1e9 - 1), 40 * MIN).state;
    expect(short.lifetime.emailArmedAt['reuben-4']).toBeUndefined();
    const rich: GameState = { ...short, totalSoulsObtained: bn(1e9) };
    const waiting = deliverEmails(rich, 100 * MIN).state;
    expect(deliverEmails(waiting, 138 * MIN).delivered).not.toContain('reuben-4');
    expect(deliverEmails(waiting, 139 * MIN).delivered).toContain('reuben-4');
  });

  it('never comes once he is dead', () => {
    const waiting = deliverEmails(afterThird(2e9), 40 * MIN).state;
    const dead: GameState = { ...waiting, flagReubenDead: true };
    expect(deliverEmails(dead, 600 * MIN).delivered).not.toContain('reuben-4');
  });

  /** A delivery pass at `now`, with the save's clock there too (as `tick` runs it). */
  const passAt = (s: GameState, now: number): ReturnType<typeof deliverEmails> =>
    deliverEmails({ ...s, lastTickAt: now }, now);

  it("comes before Fausto's knock, which follows it by seven minutes", () => {
    for (const mad of [false, true]) {
      const rich: GameState = { ...afterThird(2e9), flagFatherMad: mad };
      const waiting = passAt(rich, 40 * MIN);
      expect(waiting.delivered).not.toContain('fausto-5'); // a billion alone no longer brings him
      const warned = passAt(waiting.state, 79 * MIN);
      expect(warned.delivered).toContain('reuben-4');
      expect(warned.delivered).not.toContain('fausto-5');
      expect(passAt(warned.state, 86 * MIN - 1).delivered).not.toContain('fausto-5');
      expect(passAt(warned.state, 86 * MIN).delivered).toContain('fausto-5');
    }
  });

  it('with him dead, the mad priest alone brings the knock, and nobody else does', () => {
    const dead: GameState = { ...afterThird(2e9), flagReubenDead: true };
    expect(passAt(dead, 600 * MIN).delivered).not.toContain('fausto-5');
    expect(passAt({ ...dead, flagFatherMad: true }, 40 * MIN).delivered).toContain('fausto-5');
  });

  it('waits for his third letter when a hoard passes a billion souls first', () => {
    const hoard: GameState = { ...createInitialState('seed', 0), totalSoulsObtained: bn(2e9) };
    const later = deliverEmails(deliverEmails(hoard, 0).state, 600 * MIN);
    expect(later.delivered).not.toContain('reuben-4');
    expect(later.state.lifetime.emailArmedAt['reuben-4']).toBeUndefined();
  });
});

describe('emails — the moment a letter is earned (triggered)', () => {
  it('reports a timed email on the pass it arms, never on its later delivery', () => {
    const base = createInitialState('seed', 1_000_000);
    const tenth = withAllSins(base, 2); // total sin level 16 ≥ Fausto #1's gate of 10
    expect(totalSinLevel(tenth)).toBeGreaterThanOrEqual(10);
    const armed = deliverEmails(tenth, 1_000_000);
    expect(armed.triggered).toContain('fausto-1');
    expect(armed.delivered).not.toContain('fausto-1');
    // Already armed: neither the waiting passes nor the delivery report it again.
    expect(deliverEmails(armed.state, 1_000_000 + 1 * MIN).triggered).not.toContain('fausto-1');
    const late = deliverEmails(armed.state, 1_000_000 + 8 * MIN);
    expect(late.delivered).toContain('fausto-1');
    expect(late.triggered).not.toContain('fausto-1');
  });

  it('reports an immediate email on the pass it delivers (Fausto #5), once', () => {
    const base = createInitialState('seed', 0);
    // Reuben dead and the priest mad: the knock waits on no warning.
    const rich: GameState = {
      ...base,
      totalSoulsObtained: bn(2e9),
      flagReubenDead: true,
      flagFatherMad: true,
    };
    const r1 = deliverEmails(rich, 1);
    expect(r1.delivered).toContain('fausto-5');
    expect(r1.triggered).toContain('fausto-5');
    expect(deliverEmails(r1.state, 2).triggered).not.toContain('fausto-5');
  });

  it('reports nothing when nothing arms or fires', () => {
    const base = createInitialState('seed', 0);
    const settled = deliverEmails(base, 0).state; // arms the always-eligible newsletters
    const r = deliverEmails(settled, 1);
    expect(r.triggered).toEqual([]);
    expect(r.state).toBe(settled);
  });
});

describe('emails — random newsletters', () => {
  it('arms an always-eligible newsletter and delivers it deterministically within the window', () => {
    const base = createInitialState('seed', 0);
    const armed = deliverEmails(base, 0);
    // newsletter-local has no gate → armed immediately.
    expect(armed.state.lifetime.emailArmedAt['newsletter-local']).toBe(0);
    // Far past the 10-minute window → certainly delivered, and the schedule is reproducible.
    const a = deliverEmails(armed.state, 20 * MIN).delivered;
    const b = deliverEmails(armed.state, 20 * MIN).delivered;
    expect(a).toContain('newsletter-local');
    expect(a).toEqual(b);
  });
});

describe('emails — reply effects', () => {
  it('Father Tom #2 reply (2) maddens the priest; reply (1) does not', () => {
    const s = createInitialState('seed', 0);
    expect(applyEmailReplyEffect(s, 'fr-tom-2', 0).flagFatherMad).toBeUndefined();
    expect(applyEmailReplyEffect(s, 'fr-tom-2', 1).flagFatherMad).toBe(true);
  });

  it('agreeing to meet Reuben ends the mason without minting a soul (he is not corrupted)', () => {
    const s = createInitialState('seed', 0);
    for (const id of ['reuben-2', 'reuben-3']) {
      const met = applyEmailReplyEffect(s, id, 1);
      expect(met.flagReubenDead).toBe(true);
      expect(met.souls.toNumber()).toBe(0);
      expect(met.totalSoulsObtained.toNumber()).toBe(0);
    }
    // Re-answering (or answering reuben-3 too) still mints nothing.
    const twice = applyEmailReplyEffect(applyEmailReplyEffect(s, 'reuben-2', 1), 'reuben-3', 1);
    expect(twice.flagReubenDead).toBe(true);
    expect(twice.souls.toNumber()).toBe(0);
  });

  it('Fausto #1 threat reply closes the friendly branch (#2/#3 suppressed)', () => {
    const base = createInitialState('seed', 0);
    const threatened = applyEmailReplyEffect(base, 'fausto-1', 0);
    expect(threatened.lifetime.flagFCThreatSent).toBe(true);
    // High enough total sin level for Fausto #2's gate, but with the threat sent it must not arm.
    const high = withAllSins(threatened, 4); // total sin level 32
    expect(totalSinLevel(high)).toBeGreaterThanOrEqual(20);
    const r = deliverEmails(high, 0);
    expect(r.state.lifetime.emailArmedAt['fausto-2']).toBeUndefined();
  });
});

describe('emails — a new letter closes the replies to the last', () => {
  /** A state holding these emails, delivered in order (all on one tick). */
  function withMail(...ids: string[]): GameState {
    const base = createInitialState('seed', 0);
    const inbox = ids.map((id) => ({ id, receivedAt: 1, readAt: null, sentAt: 0 }));
    return { ...base, lifetime: { ...base.lifetime, inbox } };
  }

  it('refuses a reply once the same person has written again, effect included', () => {
    expect(answerEmail(withMail('reuben-2'), 'reuben-2', 1, 5).flagReubenDead).toBe(true);
    const s = withMail('reuben-2', 'reuben-3');
    expect(emailReplyClosed(s, 'reuben-2')).toBe(true);
    expect(answerEmail(s, 'reuben-2', 1, 5)).toBe(s);
    // The latest letter is still open.
    expect(emailReplyClosed(s, 'reuben-3')).toBe(false);
    expect(answerEmail(s, 'reuben-3', 1, 5).flagReubenDead).toBe(true);
  });

  it('closes on a letter that takes no reply itself, and on one since deleted', () => {
    const s = withMail('fausto-1', 'fausto-2');
    expect(emailReplyClosed(s, 'fausto-1')).toBe(true);
    expect(emailReplyClosed(deleteEmail(s, 'fausto-2'), 'fausto-1')).toBe(true);
  });

  it("ignores everyone else's mail", () => {
    const s = withMail('fr-tom-2', 'gideon-1', 'fr-stahl-1', 'parish-1', 'newsletter-local');
    expect(emailReplyClosed(s, 'fr-tom-2')).toBe(false);
    expect(answerEmail(s, 'fr-tom-2', 1, 5).flagFatherMad).toBe(true);
  });

  it('keeps a reply sent before the new letter came', () => {
    const answered = answerEmail(withMail('gideon-1'), 'gideon-1', 0, 5);
    const inbox = [
      ...answered.lifetime.inbox,
      { id: 'gideon-2', receivedAt: 9, readAt: null, sentAt: 0 },
    ];
    const s: GameState = { ...answered, lifetime: { ...answered.lifetime, inbox } };
    expect(emailReplyClosed(s, 'gideon-1')).toBe(true);
    expect(s.lifetime.inbox[0]!.answeredReply).toBe(0);
  });
});

describe('emails — the rectory and the ward (the Stahl arc)', () => {
  it("sends Father Stahl's second letter ten minutes after every Sin reaches III, after the first", () => {
    const base = createInitialState('seed', 1_000_000);
    const low = deliverEmails(withAllSins(base, 2), 1_000_000);
    expect(low.state.lifetime.emailArmedAt['fr-stahl-2']).toBeUndefined();

    const armed = deliverEmails(withAllSins(base, 3), 1_000_000);
    expect(armed.delivered).toContain('fr-stahl-1');
    expect(armed.triggered).toContain('fr-stahl-2');
    expect(armed.state.lifetime.emailArmedAt['fr-stahl-2']).toBe(1_000_000);
    expect(deliverEmails(armed.state, 1_000_000 + 9 * MIN).delivered).not.toContain('fr-stahl-2');
    expect(deliverEmails(armed.state, 1_000_000 + 10 * MIN).delivered).toContain('fr-stahl-2');
  });

  it('arms Father Greaves only once the rectory call is placed, and delivers him 3 minutes on', () => {
    const base = createInitialState('seed', 1_000_000);
    expect(
      deliverEmails(base, 1_000_000).state.lifetime.emailArmedAt['fr-greaves-1'],
    ).toBeUndefined();

    const called = placeCall(base, 'the-rectory');
    const armed = deliverEmails(called, 1_000_000);
    expect(armed.triggered).toContain('fr-greaves-1');
    expect(deliverEmails(armed.state, 1_000_000 + 2 * MIN).delivered).not.toContain('fr-greaves-1');
    expect(deliverEmails(armed.state, 1_000_000 + 3 * MIN).delivered).toContain('fr-greaves-1');
  });

  it('delivers Father Greaves however early, and even after the ward call has passed', () => {
    // A fresh game (no Sin levels at all) and a player who already answered Father Stahl's call.
    const late: GameState = {
      ...placeCall(createInitialState('seed', 0), 'the-rectory'),
      callsAnswered: ['the-ward'],
    };
    const armed = deliverEmails(late, 0);
    expect(deliverEmails(armed.state, 4 * MIN).delivered).toContain('fr-greaves-1');
  });

  it('sends the local news of the ward 2 minutes after the Imperium answer, never before', () => {
    const base = createInitialState('seed', 1_000_000);
    expect(deliverEmails(base, 1_000_000).state.lifetime.emailArmedAt['newsletter-ward']).toBe(
      undefined,
    );
    const commanded: GameState = { ...base, flagMarenDead: true };
    const armed = deliverEmails(commanded, 1_000_000);
    expect(armed.state.lifetime.emailArmedAt['newsletter-ward']).toBe(1_000_000);
    expect(deliverEmails(armed.state, 1_000_000 + 1 * MIN).delivered).not.toContain(
      'newsletter-ward',
    );
    expect(deliverEmails(armed.state, 1_000_000 + 2 * MIN).delivered).toContain('newsletter-ward');
  });
});

describe('emails — the Fausto curse', () => {
  it('lays the ×0.33 curse on delivery and lifts it on delete', () => {
    const base = withAllSins(createInitialState('seed', 1_000_000), 4); // total sin level 32 ≥ 31
    const armed = deliverEmails(base, 1_000_000); // arms fausto-4 (and others)
    const delivered = deliverEmails(armed.state, 1_000_000 + 8 * MIN);
    expect(delivered.delivered).toContain('fausto-4');
    expect(delivered.state.lifetime.flagFaustoCurse).toBe(true);
    // The curse cuts gold / influence / generation to 0.33×.
    const cursed = computeModifiers(delivered.state);
    const clean = computeModifiers(armed.state);
    expect(cursed.goldRateMul / clean.goldRateMul).toBeCloseTo(0.33, 5);
    // Deleting the letter lifts the curse.
    const cleared = deleteEmail(delivered.state, 'fausto-4');
    expect(cleared.lifetime.flagFaustoCurse).toBe(false);
    expect(computeModifiers(cleared).goldRateMul).toBeCloseTo(clean.goldRateMul, 5);
  });
});

describe('emails — inbox bookkeeping', () => {
  it('marks one and all emails read', () => {
    let s = deliverEmails(
      { ...createInitialState('seed', 0), totalSoulsObtained: bn(2e6) },
      1,
    ).state;
    expect(unreadCount(s)).toBeGreaterThan(0);
    const id = s.lifetime.inbox[0]!.id;
    s = markEmailRead(s, id, 5);
    expect(s.lifetime.inbox.find((e) => e.id === id)!.readAt).toBe(5);
    s = markAllEmailsRead(s, 9);
    expect(unreadCount(s)).toBe(0);
  });

  it('records a chosen reply, marking the email read, and is overwritable', () => {
    let s = deliverEmails(
      { ...createInitialState('seed', 0), totalSoulsObtained: bn(2e6) },
      1,
    ).state;
    const id = 'parish-1';
    s = answerEmail(s, id, 0, 7);
    const e = s.lifetime.inbox.find((x) => x.id === id)!;
    expect(e.answeredReply).toBe(0);
    expect(e.readAt).toBe(7);
    expect(answerEmail(s, 'no-such-id', 0, 9)).toBe(s); // unknown id → same reference
  });

  it('deletes via a flag and hides it from unread, and a deleted email never re-triggers', () => {
    const r = deliverEmails({ ...createInitialState('seed', 0), totalSoulsObtained: bn(2e6) }, 1);
    let s = r.state;
    const before = unreadCount(s);
    const id = 'parish-1';
    s = deleteEmail(s, id);
    expect(s.lifetime.inbox.find((x) => x.id === id)!.deleted).toBe(true);
    expect(unreadCount(s)).toBe(before - 1);
    expect(deleteEmail(s, id)).toBe(s); // already deleted → same reference
    expect(deliverEmails(s, 2).state.lifetime.inbox.filter((x) => x.id === id)).toHaveLength(1);
  });
});
