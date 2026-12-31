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
  devotedSouls,
  frayingActive,
  totalSinLevel,
} from './emails.js';
import { commitKatabasis, enterKatabasis } from './katabasis.js';
import { computeModifiers } from './modifiers.js';
import { placeCall } from './phone.js';

const MIN = 60_000; // one minute in ms

/** A state with every Cardinal Sin pushed to exactly level `n` (each via its Devotion threshold). */
function withAllSins(base: GameState, n: number): GameState {
  const devotion = { ...base.devotion };
  for (const s of SINS) devotion[s] = devotionForLevel(n);
  return { ...base, devotion };
}

/** A state with this many souls offered, all to one Sin (which no letter here counts by level). */
function withDevoted(base: GameState, souls: number): GameState {
  return { ...base, devotion: { ...base.devotion, gula: bn(souls) } };
}

describe('emails — by the souls offered (the parish)', () => {
  it('sends each bulletin its wait after the offering is reached, and never twice', () => {
    const base = createInitialState('seed', 0);
    for (const [id, souls, minutes] of [
      ['parish-1', 1e3, 3],
      ['parish-2', 1e6, 2],
    ] as const) {
      const short = deliverEmails(withDevoted(base, souls - 1), 0).state;
      expect(short.lifetime.emailArmedAt[id]).toBeUndefined();
      const armed = deliverEmails(withDevoted(base, souls), 0).state;
      expect(deliverEmails(armed, minutes * MIN - 1).delivered).not.toContain(id);
      const sent = deliverEmails(armed, minutes * MIN);
      expect(sent.delivered).toContain(id);
      expect(deliverEmails(sent.state, 60 * MIN).delivered).not.toContain(id);
    }
  });

  it('counts what was offered, not what was obtained, the Eternal Sin included', () => {
    const base = createInitialState('seed', 0);
    const hoard: GameState = { ...base, totalSoulsObtained: bn(1e12) };
    expect(deliverEmails(hoard, 0).triggered).not.toContain('parish-1');
    const spread = { ...withDevoted(base, 600), eternalDevotion: bn(400) };
    expect(devotedSouls(spread).toNumber()).toBe(1000);
    expect(deliverEmails(spread, 0).triggered).toContain('parish-1');
  });

  it('sends the third only over a maddened priest', () => {
    const rich = withDevoted(createInitialState('seed', 0), 1e8);
    expect(deliverEmails(rich, 0).delivered).not.toContain('parish-3');
    expect(deliverEmails({ ...rich, flagFatherMad: true }, 0).delivered).toContain('parish-3');
  });
});

describe('emails — immediate triggers', () => {
  it("thanks the player on the second return, never ahead of Father Tom's first letter", () => {
    const base: GameState = { ...createInitialState('seed', 0), katabasisCount: 2 };
    const armed = deliverEmails(base, 0);
    expect(armed.delivered).not.toContain('fr-tom-2');
    const first = deliverEmails(armed.state, 3 * MIN);
    expect(first.delivered).toContain('fr-tom-1');
    expect(deliverEmails(first.state, 3 * MIN + 1).delivered).toContain('fr-tom-2');
    const once = { ...first.state, katabasisCount: 1 };
    expect(deliverEmails(once, 3 * MIN + 1).delivered).not.toContain('fr-tom-2');
  });

  it('routes Father Stahl by the flagFatherMad branch', () => {
    const base = createInitialState('seed', 0);
    const armsAt = (level: number, mad: boolean): boolean =>
      deliverEmails({ ...withAllSins(base, level), flagFatherMad: mad }, 1).triggered.includes(
        'fr-stahl-1',
      );
    expect([armsAt(1, false), armsAt(2, false)]).toEqual([false, true]);
    expect([armsAt(0, true), armsAt(1, true)]).toEqual([false, true]);
    const armed = deliverEmails(withAllSins(base, 2), 0).state;
    expect(deliverEmails(armed, 4 * MIN - 1).delivered).not.toContain('fr-stahl-1');
    expect(deliverEmails(armed, 4 * MIN).delivered).toContain('fr-stahl-1');
  });

  it('gates the Bishop on an un-maddened priest', () => {
    const base = withAllSins(createInitialState('seed', 0), 1);
    expect(deliverEmails(base, 1).delivered).toContain('bishop-crane');
    const mad: GameState = { ...base, flagFatherMad: true };
    expect(deliverEmails(mad, 1).delivered).not.toContain('bishop-crane');
  });
});

describe('emails — timed triggers', () => {
  it('arms on first eligibility and fires only after the delay elapses', () => {
    const base = createInitialState('seed', 1_000_000);
    // gideon-1 arms at katabasisCount >= 1 and fires one minute later.
    const returned: GameState = { ...base, katabasisCount: 1 };
    const armed = deliverEmails(returned, 1_000_000);
    // Armed this tick, not yet delivered.
    expect(armed.delivered).not.toContain('gideon-1');
    expect(armed.state.lifetime.emailArmedAt['gideon-1']).toBe(1_000_000);
    const early = deliverEmails(armed.state, 1_000_000 + 1 * MIN - 1);
    expect(early.delivered).not.toContain('gideon-1');
    const late = deliverEmails(armed.state, 1_000_000 + 1 * MIN);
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
    // Plutus dispelled before the 3-minute mark → the gate fails, no delivery.
    const dispelled: GameState = {
      ...armed.state,
      lifetime: { ...armed.state.lifetime, invocations: {} },
    };
    expect(deliverEmails(dispelled, 3 * MIN).delivered).not.toContain('gideon-3');
    // Still active at the mark → delivered.
    expect(deliverEmails(armed.state, 3 * MIN).delivered).toContain('gideon-3');
  });
});

describe("emails — Reuben's final warning", () => {
  /** Total Sin level 21, the gate of his third letter. */
  function atThird(): GameState {
    const s = withAllSins(createInitialState('seed', 0), 2); // 16
    const devotion = { ...s.devotion };
    for (const sin of SINS.slice(0, 5)) devotion[sin] = devotionForLevel(3);
    return { ...s, devotion };
  }

  /** His third letter received, with `souls` ever taken. */
  function afterThird(souls: number): GameState {
    const third = deliverEmails(deliverEmails(atThird(), 0).state, 7 * MIN);
    expect(third.delivered).toContain('reuben-3');
    return { ...third.state, totalSoulsObtained: bn(souls) };
  }

  it('comes a minute after a billion souls, with no Sin level of its own', () => {
    expect(totalSinLevel(atThird())).toBe(21);
    const short = deliverEmails(afterThird(1e9 - 1), 40 * MIN).state;
    expect(short.lifetime.emailArmedAt['reuben-4']).toBeUndefined();
    const rich: GameState = { ...short, totalSoulsObtained: bn(1e9) };
    const waiting = deliverEmails(rich, 100 * MIN).state;
    expect(deliverEmails(waiting, 101 * MIN - 1).delivered).not.toContain('reuben-4');
    expect(deliverEmails(waiting, 101 * MIN).delivered).toContain('reuben-4');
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
      const warned = passAt(waiting.state, 41 * MIN);
      expect(warned.delivered).toContain('reuben-4');
      expect(warned.delivered).not.toContain('fausto-5');
      expect(passAt(warned.state, 48 * MIN - 1).delivered).not.toContain('fausto-5');
      expect(passAt(warned.state, 48 * MIN).delivered).toContain('fausto-5');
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
    const eighth = withAllSins(base, 1); // total sin level 8 ≥ Fausto #1's gate of 5
    expect(totalSinLevel(eighth)).toBeGreaterThanOrEqual(5);
    const armed = deliverEmails(eighth, 1_000_000);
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
    const r = deliverEmails(base, 1);
    expect(r.triggered).toEqual([]);
    expect(r.state).toBe(base);
  });
});

describe("emails — the Almanac's glad numbers", () => {
  const played = (minutes: number, extra: Partial<GameState> = {}): GameState => ({
    ...createInitialState('seed', 0),
    playSeconds: minutes * 60,
    ...extra,
  });

  it('come at 6 and 30 minutes of play, on the spot', () => {
    expect(deliverEmails(played(5.99), 0).delivered).toEqual([]);
    const first = deliverEmails(played(6), 0);
    expect(first.delivered).toEqual(['newsletter-local']);
    const at = (m: number) => deliverEmails({ ...first.state, playSeconds: m * 60 }, 1).delivered;
    expect(at(29.99)).toEqual([]);
    expect(at(30)).toEqual(['almanac-fair']);
  });

  it('are not sent once 10,000 souls have been offered', () => {
    const base = createInitialState('seed', 0);
    const offered = (n: number) => played(30, { devotion: withDevoted(base, n).devotion });
    expect(deliverEmails(offered(9_999), 0).delivered).toContain('newsletter-local');
    expect(deliverEmails(offered(10_000), 0).delivered).not.toContain('newsletter-local');
  });

  it('never follow a number written in the crisis', () => {
    const mail = (id: string) => ({ id, receivedAt: 0, readAt: null, sentAt: 0 });
    const s = played(30);
    const inbox = [mail('newsletter-local'), mail('almanac-fairground')];
    const late: GameState = { ...s, lifetime: { ...s.lifetime, inbox } };
    expect(deliverEmails(late, 0).delivered).not.toContain('almanac-fair');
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
    // High enough total sin level for Fausto #2's gate (13), but with the threat sent it must not arm.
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
  it("sends Father Stahl's second letter one Sin level on, after his first", () => {
    const base = createInitialState('seed', 1_000_000);
    const first = (level: number, mad: boolean): GameState => ({
      ...withAllSins(base, level),
      flagFatherMad: mad,
      lifetime: {
        ...base.lifetime,
        inbox: [{ id: 'fr-stahl-1', receivedAt: 0, readAt: null, sentAt: 0 }],
      },
    });
    const arms = (s: GameState): boolean =>
      deliverEmails(s, 1_000_000).triggered.includes('fr-stahl-2');
    expect([arms(first(2, false)), arms(first(3, false))]).toEqual([false, true]);
    expect([arms(first(1, true)), arms(first(2, true))]).toEqual([false, true]);
    expect(arms(withAllSins(base, 3))).toBe(false); // the first has not come
    const armed = deliverEmails(first(3, false), 1_000_000).state;
    expect(deliverEmails(armed, 1_000_000 + 4 * MIN - 1).delivered).not.toContain('fr-stahl-2');
    expect(deliverEmails(armed, 1_000_000 + 4 * MIN).delivered).toContain('fr-stahl-2');
  });

  it('lays Fraying with that letter: influence ×0.8, kept or deleted, until he dies', () => {
    const base = withAllSins(createInitialState('seed', 0), 3);
    const inbox = [{ id: 'fr-stahl-1', receivedAt: 0, readAt: null, sentAt: 0 }];
    const armed = deliverEmails({ ...base, lifetime: { ...base.lifetime, inbox } }, 0).state;
    expect(frayingActive(armed)).toBe(false);
    const frayed = deliverEmails(armed, 4 * MIN).state;
    expect(frayingActive(frayed)).toBe(true);
    const clean = computeModifiers(armed);
    const cut = computeModifiers(frayed);
    expect(cut.influenceRateMul / clean.influenceRateMul).toBeCloseTo(0.8, 10);
    expect(cut.goldRateMul).toBe(clean.goldRateMul);
    expect(cut.reprobateGenerationRateMul).toBe(clean.reprobateGenerationRateMul);
    expect(frayingActive(deleteEmail(frayed, 'fr-stahl-2'))).toBe(true);
    const back = commitKatabasis(enterKatabasis(frayed), 5 * MIN).state;
    expect(frayingActive(back)).toBe(true);
    expect(frayingActive({ ...back, flagMarenDead: true })).toBe(false);
  });

  it('arms Father Greaves only once the rectory call is placed, and delivers him 2 minutes on', () => {
    const base = createInitialState('seed', 1_000_000);
    expect(
      deliverEmails(base, 1_000_000).state.lifetime.emailArmedAt['fr-greaves-1'],
    ).toBeUndefined();

    const called = placeCall(base, 'the-rectory');
    const armed = deliverEmails(called, 1_000_000);
    expect(armed.triggered).toContain('fr-greaves-1');
    expect(deliverEmails(armed.state, 1_000_000 + 2 * MIN - 1).delivered).not.toContain(
      'fr-greaves-1',
    );
    expect(deliverEmails(armed.state, 1_000_000 + 2 * MIN).delivered).toContain('fr-greaves-1');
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

  it('sends the local news of the ward a minute after the Imperium answer, never before', () => {
    const base = createInitialState('seed', 1_000_000);
    expect(deliverEmails(base, 1_000_000).state.lifetime.emailArmedAt['newsletter-ward']).toBe(
      undefined,
    );
    const commanded: GameState = { ...base, flagMarenDead: true };
    const armed = deliverEmails(commanded, 1_000_000);
    expect(armed.state.lifetime.emailArmedAt['newsletter-ward']).toBe(1_000_000);
    expect(deliverEmails(armed.state, 1_000_000 + 1 * MIN - 1).delivered).not.toContain(
      'newsletter-ward',
    );
    expect(deliverEmails(armed.state, 1_000_000 + 1 * MIN).delivered).toContain('newsletter-ward');
  });
});

describe('emails — the Fausto curse', () => {
  it('lays the ×0.33 curse on delivery and lifts it on delete', () => {
    const base = withAllSins(createInitialState('seed', 1_000_000), 4); // total sin level 32 ≥ 26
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
  /** An inbox holding the first parish bulletin, delivered by the scheduler itself. */
  const withParish = (): GameState =>
    deliverEmails(deliverEmails(withDevoted(createInitialState('seed', 0), 1e3), 0).state, 3 * MIN)
      .state;

  it('marks one and all emails read', () => {
    let s = withParish();
    expect(unreadCount(s)).toBeGreaterThan(0);
    const id = s.lifetime.inbox[0]!.id;
    s = markEmailRead(s, id, 5);
    expect(s.lifetime.inbox.find((e) => e.id === id)!.readAt).toBe(5);
    s = markAllEmailsRead(s, 9);
    expect(unreadCount(s)).toBe(0);
  });

  it('records a chosen reply, marking the email read, and is overwritable', () => {
    let s = withParish();
    const id = 'parish-1';
    s = answerEmail(s, id, 0, 7);
    const e = s.lifetime.inbox.find((x) => x.id === id)!;
    expect(e.answeredReply).toBe(0);
    expect(e.readAt).toBe(7);
    expect(answerEmail(s, 'no-such-id', 0, 9)).toBe(s); // unknown id → same reference
  });

  it('deletes via a flag and hides it from unread, and a deleted email never re-triggers', () => {
    let s = withParish();
    const before = unreadCount(s);
    const id = 'parish-1';
    s = deleteEmail(s, id);
    expect(s.lifetime.inbox.find((x) => x.id === id)!.deleted).toBe(true);
    expect(unreadCount(s)).toBe(before - 1);
    expect(deleteEmail(s, id)).toBe(s); // already deleted → same reference
    expect(deliverEmails(s, 60 * MIN).state.lifetime.inbox.filter((x) => x.id === id)).toHaveLength(
      1,
    );
  });
});
