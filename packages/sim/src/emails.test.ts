import { describe, it, expect } from 'vitest';
import { bn, eq } from './bignum.js';
import { applyCallEffects } from './callBuffs.js';
import { lastFairYear } from './calendar.js';
import { createInitialState, SINS, type GameState, type ReceivedEmail } from './state.js';
import { devotionForLevel } from './progression.js';
import {
  CURSED_EMAIL_IDS,
  deliverEmails,
  EMAIL_DEFS,
  unreadCount,
  markEmailRead,
  markAllEmailsRead,
  answerEmail,
  deleteEmail,
  emailReplyClosed,
  applyEmailReplyEffect,
  smittenActive,
  totalSinLevel,
} from './emails.js';
import { commitKatabasis, enterKatabasis } from './katabasis.js';
import { computeModifiers } from './modifiers.js';
import { placeCall } from './phone.js';
import { tick } from './tick.js';

const MIN = 60_000; // one minute in ms

const fresh = (): GameState => createInitialState('seed', 0);

/** A state whose Sin levels add up to `total`, spread as evenly as they go. */
function withSinTotal(base: GameState, total: number): GameState {
  const devotion = { ...base.devotion };
  SINS.forEach((s, i) => {
    devotion[s] = devotionForLevel(Math.floor(total / 8) + (i < total % 8 ? 1 : 0));
  });
  return { ...base, devotion };
}

const withSouls = (base: GameState, souls: number): GameState => ({
  ...base,
  totalSoulsObtained: bn(souls),
});

const entry = (id: string): ReceivedEmail => ({ id, receivedAt: 0, readAt: null, sentAt: 0 });
/** A state holding these emails too, delivered in order at time 0. */
function withMail(base: GameState, ...ids: string[]): GameState {
  const inbox = [...base.lifetime.inbox, ...ids.map(entry)];
  return { ...base, lifetime: { ...base.lifetime, inbox } };
}

const ids = (s: GameState): string[] => s.lifetime.inbox.map((e) => e.id);

/** A delivery pass at `now`, with the save's clock there too (as `tick` runs it). */
const passAt = (s: GameState, now: number): ReturnType<typeof deliverEmails> =>
  deliverEmails({ ...s, lastTickAt: now }, now);

/** Passes every ten seconds for `minutes`, and the minute each letter came. */
function run(s: GameState, minutes: number): { state: GameState; at: Record<string, number> } {
  const at: Record<string, number> = {};
  for (let now = 0; now <= minutes * MIN; now += 10_000) {
    const r = passAt(s, now);
    for (const id of r.delivered) at[id] = now / MIN;
    s = r.state;
  }
  return { state: s, at };
}

/** Expect `id` to arm in `s` and to come exactly `minutes` later. */
function expectTimed(s: GameState, id: string, minutes: number): void {
  const armed = passAt(s, 0);
  expect(armed.triggered, id).toContain(id);
  expect(passAt(armed.state, minutes * MIN - 1).delivered, id).not.toContain(id);
  expect(passAt(armed.state, minutes * MIN).delivered, id).toContain(id);
}
const arms = (s: GameState, id: string): boolean => passAt(s, 0).triggered.includes(id);

describe('emails: by the souls obtained', () => {
  const MARKS = [
    ['newsletter-local', 24],
    ['almanac-fair', 689],
    ['parish-1', 990],
    ['almanac-fairground', 2_569],
    ['gideon-insurer', 9_734],
    ['almanac-bridge', 34_090],
    ['gideon-renewal', 68_412],
    ['almanac-last', 87_065],
    ['parish-2', 784_065],
    ['parish-3', 851_059_943],
  ] as const;

  it('sends each the moment its mark is reached, in this order, and never twice', () => {
    let s = fresh();
    for (const [id, souls] of MARKS) {
      const short = deliverEmails(withSouls(s, souls - 1), 0);
      expect(short.delivered, id).toEqual([]);
      const sent = deliverEmails(withSouls(s, souls), 0);
      expect(sent.delivered, id).toEqual([id]);
      s = sent.state;
      expect(deliverEmails(s, 60 * MIN).delivered, id).toEqual([]);
    }
  });

  it('counts what was obtained, not what was offered', () => {
    expect(deliverEmails(withSinTotal(fresh(), 1), 0).delivered).toEqual([]);
  });

  it('keeps the order of the paper and of Gideon when one cull passes several marks', () => {
    const { delivered } = deliverEmails(withSouls(fresh(), 1e5), 0);
    const almanac = delivered.filter((id) => /^(newsletter-local|almanac-)/.test(id));
    expect(almanac).toEqual(
      MARKS.map(([id]) => id as string).filter((id) => /^(newsletter-local|almanac-)/.test(id)),
    );
    expect(delivered.indexOf('gideon-insurer')).toBeLessThan(delivered.indexOf('gideon-renewal'));
  });

  it('never goes back to a lighter number, or to insurers already gone (an older save)', () => {
    const s = withSouls(withMail(fresh(), 'almanac-bridge', 'gideon-renewal'), 1e5);
    const { delivered } = deliverEmails(s, 0);
    expect(delivered).toContain('almanac-last');
    for (const id of ['newsletter-local', 'almanac-fair', 'almanac-fairground', 'gideon-insurer'])
      expect(delivered).not.toContain(id);
  });

  it('moves no resource and no random stream', () => {
    const s = withSouls(fresh(), 1e9);
    const next = deliverEmails(s, 0).state;
    expect(eq(next.souls, s.souls) && eq(next.lifetime.gold, s.lifetime.gold)).toBe(true);
    expect(eq(next.totalSoulsObtained, s.totalSoulsObtained)).toBe(true);
    expect(next.rngState).toBe(s.rngState);
  });

  it('names the fair that has been held, and keeps the year', () => {
    expect(lastFairYear(Date.UTC(2015, 8, 30))).toBe(2014);
    expect(lastFairYear(Date.UTC(2015, 9, 1))).toBe(2015);
    expect(lastFairYear(Date.UTC(2018, 0, 1))).toBe(2017);
    let s = deliverEmails(withSouls(fresh(), 689), 0).state;
    for (let i = 0; i < 4; i += 1) s = commitKatabasis(enterKatabasis(s), 0).state;
    const fair = s.lifetime.inbox.find((e) => e.id === 'almanac-fair');
    expect(fair).toMatchObject({ vars: { fairYear: 2014 }, variant: 'retitled' });
  });
});

describe('emails: by the descents', () => {
  const returned = (n: number): GameState => ({ ...fresh(), katabasisCount: n });

  it('follow the first three returns', () => {
    expect(arms(returned(0), 'gideon-1')).toBe(false);
    expectTimed(returned(1), 'gideon-1', 7);
    expectTimed(returned(1), 'fr-tom-1', 3);
    for (const id of ['gideon-2', 'fr-tom-2']) expect(arms(returned(1), id)).toBe(false);
    expectTimed(returned(2), 'gideon-2', 7);
    expectTimed(returned(2), 'fr-tom-2', 3);
    expect(arms(returned(2), 'bishop-crane')).toBe(false);
    expectTimed(returned(3), 'bishop-crane', 3);
  });
});

describe('emails: what the player has', () => {
  it('re-checks the fire gate at delivery (Gideon #3 only if Plutus is still active)', () => {
    const base = fresh();
    const withPlutus: GameState = {
      ...base,
      lifetime: { ...base.lifetime, invocations: { plutus: 1 } },
    };
    expectTimed(withPlutus, 'gideon-3', 3);
    const armed = deliverEmails(withPlutus, 0).state;
    // Plutus dispelled before the 3-minute mark → the gate fails, no delivery.
    const dispelled: GameState = { ...armed, lifetime: { ...armed.lifetime, invocations: {} } };
    expect(deliverEmails(dispelled, 3 * MIN).delivered).not.toContain('gideon-3');
  });

  it('sends Gideon #4 a minute after the Thirty Pieces of Silver', () => {
    const base = fresh();
    const maleficia = ['thirty_pieces_of_silver'];
    expectTimed({ ...base, lifetime: { ...base.lifetime, maleficia } }, 'gideon-4', 1);
  });
});

describe('emails: the Church', () => {
  const mad = (s: GameState): GameState => ({ ...s, flagFatherMad: true });

  it("turns Father Tom with the Bishop's letter, which never comes once he has turned", () => {
    const back: GameState = { ...fresh(), katabasisCount: 3 };
    expect(arms(mad(back), 'bishop-crane')).toBe(false);
    const armed = deliverEmails(back, 0).state;
    expect(armed.flagFatherMad).toBeUndefined();
    expect(deliverEmails(armed, 3 * MIN).state.flagFatherMad).toBe(true);
    // Turned while the letter was on its way: it is not sent.
    expect(deliverEmails(mad(armed), 3 * MIN).delivered).not.toContain('bishop-crane');
  });

  it('brings Father Stahl two minutes after Father Tom has turned, either way', () => {
    expect(arms(withSinTotal(fresh(), 32), 'fr-stahl-1')).toBe(false);
    expectTimed(mad(fresh()), 'fr-stahl-1', 2);
    const replied = answerEmail(withMail(fresh(), 'fr-tom-2'), 'fr-tom-2', 1, 0);
    expectTimed(replied, 'fr-stahl-1', 2);
    const { at } = run({ ...fresh(), katabasisCount: 3 }, 10);
    expect(at['fr-stahl-1']! - at['bishop-crane']!).toBeCloseTo(2, 0);
  });

  it('brings his second a minute after every Sin is at level II, never ahead of his first', () => {
    const first = withMail(mad(fresh()), 'fr-stahl-1');
    expect(arms(withSinTotal(first, 15), 'fr-stahl-2')).toBe(false);
    expect(arms({ ...withSinTotal(first, 16), flagFatherMad: false }, 'fr-stahl-2')).toBe(false);
    expectTimed(withSinTotal(first, 16), 'fr-stahl-2', 1);
    const { state } = run(withSinTotal(mad(fresh()), 16), 10);
    expect(ids(state).indexOf('fr-stahl-1')).toBeGreaterThan(-1);
    expect(ids(state).indexOf('fr-stahl-2')).toBeGreaterThan(ids(state).indexOf('fr-stahl-1'));
  });

  it('lays Smitten with that letter: influence ×0.8, kept or deleted, until he dies', () => {
    const armed = deliverEmails(withSinTotal(withMail(mad(fresh()), 'fr-stahl-1'), 16), 0).state;
    expect(smittenActive(armed)).toBe(false);
    const smitten = deliverEmails(armed, 1 * MIN).state;
    expect(smittenActive(smitten)).toBe(true);
    const clean = computeModifiers(armed);
    const cut = computeModifiers(smitten);
    expect(cut.influenceRateMul / clean.influenceRateMul).toBeCloseTo(0.8, 10);
    expect(cut.goldRateMul).toBe(clean.goldRateMul);
    expect(cut.reprobateGenerationRateMul).toBe(clean.reprobateGenerationRateMul);
    expect(smittenActive(deleteEmail(smitten, 'fr-stahl-2'))).toBe(true);
    const back = commitKatabasis(enterKatabasis(smitten), 2 * MIN).state;
    expect(smittenActive(back)).toBe(true);
    expect(smittenActive({ ...back, flagMarenDead: true })).toBe(false);
  });

  it('delivers Father Greaves a minute after the rectory call, however early or late', () => {
    expect(arms(fresh(), 'fr-greaves-1')).toBe(false);
    expectTimed(placeCall(fresh(), 'the-rectory'), 'fr-greaves-1', 1);
    const late = { ...placeCall(fresh(), 'the-rectory'), callsAnswered: ['the-ward'] };
    expectTimed(late, 'fr-greaves-1', 1);
  });
});

describe('the night on the ward', () => {
  const play = (s: GameState, minutes: number): GameState => {
    for (let i = 0; i < minutes * 6; i += 1) s = tick(s, 10).state;
    return s;
  };
  const night = (s: GameState): GameState =>
    applyCallEffects(s, [{ kind: 'setFlag', flag: 'flagMarenDead' }], 'the-ward');
  const report = (s: GameState) => s.lifetime.inbox.find((e) => e.id === 'newsletter-ward');

  it('is reported a minute later, with its own date, and earns the achievement', () => {
    expectTimed({ ...fresh(), flagMarenDead: true }, 'newsletter-ward', 1);
    const start = play(fresh(), 15);
    const told = play(night(start), 3);
    expect(report(told)).toMatchObject({ vars: { ward: start.calendar.at } });
    expect(told.achievements).toContain('the_last_rite');
    expect(eq(told.souls, start.souls)).toBe(true);
  });

  it('keeps that date when the player descends straight after', () => {
    const before = night(play(fresh(), 15));
    const gone = tick(before, 10).state;
    const back = commitKatabasis(enterKatabasis(gone), gone.lastTickAt).state;
    expect(report(back)).toBeUndefined(); // the real delay still runs
    const told = report(play(back, 3));
    expect(told?.vars).toEqual({ ward: before.calendar.at });
    expect(told?.sentAt).toBeGreaterThan(back.calendar.at);
  });

  it('never happens for a call that was missed or answered otherwise', () => {
    const s = play({ ...fresh(), callsAnswered: ['the-ward'] }, 30);
    expect(s.wardAt).toBeUndefined();
    expect(report(s)).toBeUndefined();
  });
});

describe('emails: Fausto', () => {
  const second = (total: number): GameState =>
    withSinTotal(withMail(fresh(), 'fausto-1', 'fausto-2'), total);

  it("writes four minutes after Father Stahl's first letter, whatever the Sins", () => {
    expect(arms(withSinTotal(fresh(), 32), 'fausto-1')).toBe(false);
    expectTimed(withMail(fresh(), 'fr-stahl-1'), 'fausto-1', 4);
  });

  it('writes again at Sin levels 18, after the first', () => {
    expect(arms(withSinTotal(fresh(), 18), 'fausto-2')).toBe(false);
    const first = withMail(fresh(), 'fausto-1');
    expect(arms(withSinTotal(first, 17), 'fausto-2')).toBe(false);
    expectTimed(withSinTotal(first, 18), 'fausto-2', 4);
  });

  it('writes the third at Sin levels 23 as a friend or as a foe, never both', () => {
    for (const id of CURSED_EMAIL_IDS) expect(arms(second(22), id)).toBe(false);
    expectTimed(second(23), 'fausto-3-friend', 4);
    expect(arms(second(23), 'fausto-3-foe')).toBe(false);
    const foe = answerEmail(second(23), 'fausto-2', 0, 0);
    expect(foe.lifetime.flagFCThreatSent).toBe(true);
    expectTimed(foe, 'fausto-3-foe', 4);
    expect(arms(foe, 'fausto-3-friend')).toBe(false);
    // Threatened while the friendly letter was on its way: that one is never sent.
    const waiting = passAt(second(23), 0).state;
    const { state } = run(answerEmail(waiting, 'fausto-2', 0, 0), 30);
    expect(ids(state)).toContain('fausto-3-foe');
    expect(ids(state)).not.toContain('fausto-3-friend');
  });

  it('always leaves time to send the threat, though one descent pass both gates', () => {
    const { at } = run(withSinTotal(withMail(fresh(), 'fausto-1'), 24), 30);
    expect(at['fausto-3-friend']! - at['fausto-2']!).toBeGreaterThanOrEqual(4);
  });

  it('lays the ×0.33 curse with the third letter, either one, and lifts it on delete', () => {
    for (const [id, s] of [
      ['fausto-3-friend', second(23)],
      ['fausto-3-foe', answerEmail(second(23), 'fausto-2', 0, 0)],
    ] as const) {
      const armed = deliverEmails(s, 0).state;
      const told = deliverEmails(armed, 4 * MIN);
      expect(told.delivered).toContain(id);
      expect(told.state.lifetime.flagFaustoCurse).toBe(true);
      const clean = computeModifiers(armed);
      const cursed = computeModifiers(told.state);
      for (const k of ['goldRateMul', 'influenceRateMul', 'reprobateGenerationRateMul'] as const)
        expect(cursed[k] / clean[k], k).toBeCloseTo(0.33, 5);
      const cleared = deleteEmail(told.state, id);
      expect(cleared.lifetime.flagFaustoCurse).toBe(false);
      expect(computeModifiers(cleared).goldRateMul).toBeCloseTo(clean.goldRateMul, 5);
    }
  });

  it("knocks three minutes after the parish's third bulletin and his own third letter", () => {
    const thanked = withMail(fresh(), 'parish-3');
    expect(arms(thanked, 'fausto-5')).toBe(false);
    for (const id of CURSED_EMAIL_IDS) {
      expect(arms(withMail(fresh(), id), 'fausto-5')).toBe(false);
      expectTimed(withMail(thanked, id), 'fausto-5', 3);
    }
  });
});

describe('emails: Reuben', () => {
  it('writes at Sin levels 2, 13, 21 and 25', () => {
    let s = fresh();
    for (const [id, total, minutes] of [
      ['reuben-1', 2, 2],
      ['reuben-2', 13, 6],
      ['reuben-3', 21, 7],
      ['reuben-4', 25, 7],
    ] as const) {
      expect(arms(withSinTotal(s, total - 1), id), id).toBe(false);
      expectTimed(withSinTotal(s, total), id, minutes);
      s = withMail(s, id);
    }
  });

  it('keeps his letters in order, and time to answer the third, though one descent pass every gate', () => {
    const { state, at } = run(withSinTotal(fresh(), 32), 40);
    expect(ids(state).filter((id) => id.startsWith('reuben'))).toEqual([
      'reuben-1',
      'reuben-2',
      'reuben-3',
      'reuben-4',
    ]);
    expect(at['reuben-4']! - at['reuben-3']!).toBeGreaterThanOrEqual(7);
  });

  it('writes no more once he is dead', () => {
    const third = withSinTotal(withMail(fresh(), 'reuben-1', 'reuben-2', 'reuben-3'), 32);
    const waiting = passAt(third, 0).state;
    const dead = answerEmail(waiting, 'reuben-3', 1, 0);
    expect(dead.flagReubenDead).toBe(true);
    expect(run(dead, 40).at['reuben-4']).toBeUndefined();
  });
});

describe('emails: the moment a letter is earned (triggered)', () => {
  it('reports a timed email on the pass it arms, never on its later delivery', () => {
    const armed = deliverEmails(withMail(fresh(), 'fr-stahl-1'), 0);
    expect(armed.triggered).toContain('fausto-1');
    expect(armed.delivered).not.toContain('fausto-1');
    // Already armed: neither the waiting passes nor the delivery report it again.
    expect(deliverEmails(armed.state, 1 * MIN).triggered).not.toContain('fausto-1');
    const late = deliverEmails(armed.state, 4 * MIN);
    expect(late.delivered).toContain('fausto-1');
    expect(late.triggered).not.toContain('fausto-1');
  });

  it('reports nothing, and returns the same state, when nothing arms or fires', () => {
    const base = fresh();
    const r = deliverEmails(base, 1);
    expect(r.triggered).toEqual([]);
    expect(r.state).toBe(base);
  });
});

describe('emails: reply effects', () => {
  it('Father Tom #2 reply (2) maddens the priest; reply (1) does not', () => {
    expect(applyEmailReplyEffect(fresh(), 'fr-tom-2', 0).flagFatherMad).toBeUndefined();
    expect(applyEmailReplyEffect(fresh(), 'fr-tom-2', 1).flagFatherMad).toBe(true);
  });

  it('agreeing to meet Reuben ends the mason without minting a soul (he is not corrupted)', () => {
    // `reuben-2` no longer offers it, but one delivered before ADR-048 still does.
    for (const id of ['reuben-2', 'reuben-3']) {
      expect(applyEmailReplyEffect(fresh(), id, 0).flagReubenDead).toBeUndefined();
      const met = applyEmailReplyEffect(fresh(), id, 1);
      expect(met.flagReubenDead).toBe(true);
      expect(met.souls.toNumber()).toBe(0);
      expect(met.totalSoulsObtained.toNumber()).toBe(0);
    }
  });

  it('sends the threat in answer to Fausto #2, or to a #1 delivered before ADR-048', () => {
    for (const id of ['fausto-1', 'fausto-2'])
      expect(applyEmailReplyEffect(fresh(), id, 0).lifetime.flagFCThreatSent).toBe(true);
    // An older save that sent it then is not offered a home, and goes straight to the foe's letter.
    const old = applyEmailReplyEffect(withMail(fresh(), 'fausto-1'), 'fausto-1', 0);
    const s = withSinTotal(old, 24);
    expect(totalSinLevel(s)).toBe(24);
    expect(arms(s, 'fausto-2')).toBe(false);
    expect(arms(s, 'fausto-3-foe')).toBe(true);
    // Unless it already holds the letter that became the friendly one.
    expect(arms(withMail(s, 'fausto-3-friend'), 'fausto-3-foe')).toBe(false);
  });
});

describe('emails: a new letter closes the replies to the last', () => {
  const holding = (...mail: string[]): GameState => withMail(fresh(), ...mail);

  it('refuses a reply once the same person has written again, effect included', () => {
    expect(answerEmail(holding('reuben-3'), 'reuben-3', 1, 5).flagReubenDead).toBe(true);
    const s = holding('reuben-3', 'reuben-4');
    expect(emailReplyClosed(s, 'reuben-3')).toBe(true);
    expect(answerEmail(s, 'reuben-3', 1, 5)).toBe(s);
  });

  it('closes on a letter that takes no reply itself, and on one since deleted', () => {
    const s = holding('fausto-2', 'fausto-3-friend');
    expect(emailReplyClosed(s, 'fausto-2')).toBe(true);
    expect(emailReplyClosed(deleteEmail(s, 'fausto-3-friend'), 'fausto-2')).toBe(true);
  });

  it("ignores everyone else's mail", () => {
    const s = holding('fr-tom-2', 'gideon-1', 'fr-stahl-1', 'parish-1', 'newsletter-local');
    expect(emailReplyClosed(s, 'fr-tom-2')).toBe(false);
    expect(answerEmail(s, 'fr-tom-2', 1, 5).flagFatherMad).toBe(true);
  });

  it('keeps a reply sent before the new letter came', () => {
    const s = withMail(answerEmail(holding('gideon-1'), 'gideon-1', 0, 5), 'gideon-2');
    expect(emailReplyClosed(s, 'gideon-1')).toBe(true);
    expect(s.lifetime.inbox[0]!.answeredReply).toBe(0);
  });
});

describe('emails: inbox bookkeeping', () => {
  /** An inbox holding the first parish bulletin among others, delivered by the scheduler itself. */
  const withParish = (): GameState => deliverEmails(withSouls(fresh(), 1e3), 0).state;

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
    const s = answerEmail(withParish(), 'parish-1', 0, 7);
    const e = s.lifetime.inbox.find((x) => x.id === 'parish-1')!;
    expect(e.answeredReply).toBe(0);
    expect(e.readAt).toBe(7);
    expect(answerEmail(s, 'no-such-id', 0, 9)).toBe(s); // unknown id → same reference
  });

  it('deletes via a flag and hides it from unread, and a deleted email never re-triggers', () => {
    let s = withParish();
    const before = unreadCount(s);
    s = deleteEmail(s, 'parish-1');
    expect(s.lifetime.inbox.find((x) => x.id === 'parish-1')!.deleted).toBe(true);
    expect(unreadCount(s)).toBe(before - 1);
    expect(deleteEmail(s, 'parish-1')).toBe(s); // already deleted → same reference
    const later = deliverEmails(s, 60 * MIN).state;
    expect(ids(later).filter((id) => id === 'parish-1')).toHaveLength(1);
  });

  it('has no id twice', () => {
    expect(new Set(EMAIL_DEFS.map((d) => d.id)).size).toBe(EMAIL_DEFS.length);
  });
});

describe('time played', () => {
  it('counts live seconds, a descent in progress included, and carries across lifetimes', () => {
    const s = tick(fresh(), 120).state;
    expect(s.playSeconds).toBeCloseTo(120, 6);
    const below = tick(enterKatabasis(s), 10).state;
    expect(below.playSeconds).toBeCloseTo(130, 6);
    expect(commitKatabasis(below, below.lastTickAt).state.playSeconds).toBeCloseTo(130, 6);
  });
});
