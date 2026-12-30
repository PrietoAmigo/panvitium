/** World correspondence (ADR-045): what is sent, when, in which copy, and what never happens. */
import { describe, expect, it } from 'vitest';
import { bn, eq } from './bignum.js';
import {
  BULLETIN_DEFS,
  lastFairYear,
  nextBulletin,
  WORLD_MAIL_GAP_SECONDS,
  WORLD_MAIL_LEAD_GAP_SECONDS,
} from './bulletins.js';
import { applyCallEffects } from './callBuffs.js';
import { civilParts } from './calendar.js';
import { deleteEmail, deliverEmails, EMAIL_DEFS, emailReplyClosed } from './emails.js';
import { commitKatabasis, enterKatabasis, offerDevotion } from './katabasis.js';
import { placeCall } from './phone.js';
import { devotionForLevel } from './progression.js';
import { createInitialState, SINS, type GameState, type ReceivedEmail, type Sin } from './state.js';
import { tick } from './tick.js';
import { WORLD_STAGE_REACH } from './world.js';

const MIN = 60;
const fresh = (seed = 's'): GameState => createInitialState(seed, 0);
const reaching = (s: GameState, stage: number): GameState => ({
  ...s,
  totalSoulsObtained: bn(WORLD_STAGE_REACH[stage] as number),
});
const sinAt = (s: GameState, levels: Partial<Record<Sin, number>>): GameState => {
  const devotion = { ...s.devotion };
  for (const sin of SINS) {
    if (levels[sin] !== undefined) devotion[sin] = bn(devotionForLevel(levels[sin] as number));
  }
  return { ...s, devotion };
};
/** Play `minutes` of live time in ten-second steps. */
const play = (s: GameState, minutes: number): GameState => {
  for (let i = 0; i < minutes * 6; i += 1) s = tick(s, 10).state;
  return s;
};
const descend = (s: GameState): GameState => commitKatabasis(enterKatabasis(s), s.lastTickAt).state;
const mail = (s: GameState, id: string): ReceivedEmail | undefined =>
  s.lifetime.inbox.find((e) => e.id === id);
const ids = (s: GameState): string[] => s.lifetime.inbox.map((e) => e.id);
const BULLETIN_IDS = new Set(BULLETIN_DEFS.map((d) => d.id));
const bulletins = (s: GameState): string[] => ids(s).filter((id) => BULLETIN_IDS.has(id));

describe('bulletins: pacing', () => {
  it('sends nothing to a world that has noticed nothing', () => {
    expect(bulletins(play(fresh(), 60))).toEqual([]);
  });

  it('sends the lead at once, then keeps its distance', () => {
    let s = play(fresh(), 15); // the opening newsletters are out of the way
    s = play(reaching(s, 1), WORLD_MAIL_LEAD_GAP_SECONDS / MIN + 1);
    expect(bulletins(s)[0]).toBe('regional-staffing');
    expect(bulletins(play(reaching(play(fresh(), 15), 2), 1))).toEqual(['national-returns']);
    // Never two in one update, and never closer than the gap.
    s = reaching(play(fresh(), 15), 2);
    let last = -Infinity;
    for (let i = 0; i < 90 * 6; i += 1) {
      const r = tick(s, 10);
      const sent = r.emailsDelivered.filter((id) => BULLETIN_IDS.has(id));
      expect(sent.length).toBeLessThanOrEqual(1);
      if (sent.length > 0) {
        expect(i * 10 - last).toBeGreaterThanOrEqual(WORLD_MAIL_LEAD_GAP_SECONDS);
        last = i * 10;
      }
      s = r.state;
    }
    expect(WORLD_MAIL_GAP_SECONDS).toBeGreaterThan(WORLD_MAIL_LEAD_GAP_SECONDS);
  });

  it('condenses a jump over several stages into one letter that looks back', () => {
    const s = play(reaching(play(fresh(), 15), 4), 1);
    expect(bulletins(s)).toEqual(['world-settlement']);
    expect(mail(s, 'world-settlement')?.variant).toBe('condensed');
    // The stages it passed are not reported late.
    const later = play(s, 6 * 60);
    expect(ids(later)).not.toContain('regional-staffing');
    expect(ids(later)).not.toContain('national-returns');
    expect(ids(later)).not.toContain('intl-registry');
    // One that saw the earlier stages gets the plain copy.
    let seen = play(reaching(play(fresh(), 15), 2), 20);
    seen = play(reaching(seen, 3), 20);
    expect(mail(seen, 'intl-registry')?.variant).toBe('ordinary');
    seen = play(reaching(seen, 4), 20);
    expect(mail(seen, 'world-settlement')?.variant).toBe('ordinary');
  });

  it('starves nothing: every eligible bulletin comes while its stage lasts', () => {
    const s = play(reaching(play(fresh(), 15), 3), 12 * 60);
    expect(nextBulletin(s)).toBeNull();
    expect(new Set(bulletins(s)).size).toBe(bulletins(s).length);
  });

  it('needs no particular Sin: the world story runs with no Devotion at all', () => {
    let s = play(fresh(), 15);
    for (const stage of [1, 2, 3, 4, 5]) s = play(reaching(s, stage), 30);
    for (const lead of BULLETIN_DEFS.filter((d) => d.lead)) expect(ids(s)).toContain(lead.id);
    expect(mail(s, 'national-inquiry')?.variant).toBe('balanced');
  });

  it('leaves the shared random stream alone, and is the same twice', () => {
    const run = (): GameState => play(reaching(fresh(), 3), 60);
    expect(run()).toEqual(run());
    const s = fresh();
    expect(deliverEmails(reaching(s, 3), 0).state.rngState).toBe(s.rngState);
  });

  it('never moves a resource', () => {
    let s = reaching(fresh(), 5);
    for (let i = 0; i < 40; i += 1) {
      const next = deliverEmails({ ...s, world: { ...s.world, mailGap: 0 } }, i * 1e7).state;
      expect(eq(next.souls, s.souls) && eq(next.lifetime.gold, s.lifetime.gold)).toBe(true);
      expect(eq(next.totalSoulsObtained, s.totalSoulsObtained)).toBe(true);
      expect(next.lifetime.reprobates).toBe(s.lifetime.reprobates);
      s = next;
    }
  });

  it('does not hold up story mail', () => {
    const s = { ...reaching(fresh(), 3), world: { stageAt: {}, mailGap: 1e6 } };
    expect(deliverEmails(s, 0).delivered).toContain('parish-1');
  });
});

describe('bulletins: the letters of an absence', () => {
  it('sends at most two, dated inside it, in order, on working days', () => {
    const before = play(reaching(play(fresh(), 15), 2), 5);
    const after = descend(before);
    const added = after.lifetime.inbox.slice(before.lifetime.inbox.length);
    expect(added).toHaveLength(2);
    let last = before.calendar.at;
    for (const e of added) {
      expect(e.sentAt).toBeGreaterThan(last);
      expect(e.sentAt).toBeLessThan(after.calendar.at);
      expect([0, 6]).not.toContain(civilParts(e.sentAt).weekday);
      expect(e.readAt).toBeNull();
      last = e.sentAt;
    }
    // Nothing more until the gap has run.
    expect(tick(after, 10).state.lifetime.inbox).toHaveLength(after.lifetime.inbox.length);
  });

  it('sends none when nothing was afoot: a descent owes nobody a letter', () => {
    expect(descend(play(fresh(), 15)).lifetime.inbox).toHaveLength(5);
  });

  it('never backdates what was chosen at the return', () => {
    const before = sinAt(play(reaching(play(fresh(), 15), 2), 5), { ira: 1 });
    let menu = enterKatabasis({ ...before, souls: bn(1e9) });
    menu = offerDevotion(menu, 'tristitia', devotionForLevel(3));
    const after = commitKatabasis(menu, 0).state;
    expect(mail(after, 'national-inquiry')?.variant).toBe('ira');
    // Nor sends into an absence what was written to someone at home.
    const away = BULLETIN_DEFS.filter((d) => d.home).map((d) => d.id);
    const added = ids(after).slice(before.lifetime.inbox.length);
    for (const id of added) expect(away).not.toContain(id);
  });
});

describe('bulletins: history is fixed at delivery', () => {
  it('keeps date, copy and numbers through years, stages and a change of Sin', () => {
    let s = sinAt(reaching(play(fresh(), 15), 2), { ira: 2 });
    s = play(s, 30);
    const kept = s.lifetime.inbox;
    expect(mail(s, 'national-inquiry')?.variant).toBe('ira');
    s = sinAt(reaching(s, 5), { tristitia: 4 });
    for (let i = 0; i < 6; i += 1) s = descend(play(s, 5));
    s = deleteEmail(s, 'national-returns');
    for (const [i, e] of kept.entries()) {
      const now = s.lifetime.inbox[i] as ReceivedEmail;
      expect({ ...now, deleted: undefined }).toEqual({ ...e, deleted: undefined });
    }
  });

  it('never sends again what was deleted unread', () => {
    let s = play(reaching(play(fresh(), 15), 2), 5);
    s = deleteEmail(s, 'national-returns');
    s = play(s, 120);
    expect(ids(s).filter((id) => id === 'national-returns')).toHaveLength(1);
  });
});

describe('bulletins: publications and people', () => {
  it('lets the Almanac cease, for good, and only after it was read of', () => {
    let s = reaching(play(fresh(), 15), 5);
    s = play(s, 8 * 60);
    const at = ids(s).indexOf('almanac-last');
    expect(at).toBeGreaterThan(-1);
    expect(ids(s).slice(at + 1)).not.toContain('almanac-bridge');
    const never = { ...fresh(), world: { stageAt: {}, mailGap: 0 } };
    const early = reaching(never, 5); // newsletter-local has not come
    expect(nextBulletin(early)?.id).toBe('civil-registry');
    expect(BULLETIN_DEFS.find((d) => d.id === 'almanac-last')?.requires?.(early)).toBe(false);
  });

  it("brings Gideon's nephew into the firm after years, not months", () => {
    let s = play(fresh(), 15);
    s = play(descend(s), 60 * 4);
    expect(ids(s)).toContain('gideon-office');
    for (let i = 0; i < 8; i += 1) s = play(descend(s), 15);
    expect(ids(s)).not.toContain('gideon-daniel');
    for (let i = 0; i < 2; i += 1) s = play(descend(s), 15);
    const [then, now] = [mail(s, 'gideon-office'), mail(s, 'gideon-daniel')];
    expect(now?.variant).toBe('ordinary');
    expect(civilParts(now?.sentAt ?? 0).year - civilParts(then?.sentAt ?? 0).year).toBe(3);
  });

  it('closes the replies to an earlier letter of his, as any later letter does', () => {
    let s = play(descend(play(fresh(), 15)), 5);
    expect(emailReplyClosed(s, 'gideon-1')).toBe(false);
    s = play(s, 60 * 4);
    expect(emailReplyClosed(s, 'gideon-1')).toBe(true);
  });

  it('names the fair that has been held', () => {
    expect(lastFairYear(Date.UTC(2015, 8, 30))).toBe(2014);
    expect(lastFairYear(Date.UTC(2015, 9, 1))).toBe(2015);
    expect(lastFairYear(Date.UTC(2018, 0, 1))).toBe(2017);
  });
});

describe('newsletters: the copy fits the world it lands in', () => {
  const local = (stage: number): string | undefined =>
    mail(play(reaching(fresh(), stage), 11), 'newsletter-local')?.variant;

  it('sends a first Almanac late in the crisis as a crisis issue', () => {
    expect([0, 1, 2, 3, 4, 5].map(local)).toEqual([
      'ordinary',
      'strained',
      'strained',
      'crisis',
      'crisis',
      'crisis',
    ]);
  });

  it('speaks of the cold only in the cold months', () => {
    const appeal = (month: number): string | undefined => {
      const s = { ...fresh(), calendar: { at: Date.UTC(2016, month - 1, 10, 9), carry: 0 } };
      return mail(play(s, 11), 'newsletter-charity')?.variant;
    };
    expect(appeal(1)).toBe('ordinary');
    expect(appeal(6)).toBe('ordinary-warm');
    expect(appeal(11)).toBe('ordinary');
  });

  it('lets the two Acedia letters come in either order', () => {
    const orders = new Set<boolean>();
    for (let i = 0; i < 40; i += 1) {
      const s = play(sinAt(createInitialState('s', i * 1000), { acedia: 2 }), 12);
      orders.add(ids(s).indexOf('newsletter-health') < ids(s).indexOf('newsletter-attention'));
    }
    expect(orders.size).toBe(2);
  });

  it('follows the seismic bulletin only when there was one, and once the check is done', () => {
    const s = play(reaching(fresh(), 3), 5 * 60);
    // Its first bulletin came late and says all of it already.
    expect(mail(s, 'newsletter-seismic')?.variant).toBe('corroborated');
    expect(ids(s)).not.toContain('seismic-followup');
    const early = descend(play(fresh(), 15));
    expect(ids(play(reaching(early, 3), 5 * 60))).toContain('seismic-followup');
  });

  it('differs between an Ira build and one of Tristitia or Acedia', () => {
    const run = (sin: Sin): GameState => {
      let s = sinAt(play(fresh(), 15), { [sin]: 2 });
      s = play(reaching(s, 1), 15);
      s = descend(play(reaching(s, 2), 15));
      return play(s, 40);
    };
    const [ira, tristitia, acedia] = [run('ira'), run('tristitia'), run('acedia')];
    const story = (s: GameState): string[] => [
      ...ids(s).filter((id) => id.startsWith('newsletter-')),
      `${mail(s, 'national-inquiry')?.variant}/${mail(s, 'national-intervention')?.variant}`,
    ];
    expect(story(ira)).toContain('newsletter-crime');
    expect(story(ira)).toContain('ira/violence');
    expect(story(tristitia)).toContain('newsletter-tristitia');
    expect(story(tristitia)).toContain('tristitia/stillness');
    expect(story(acedia)).toContain('newsletter-attention');
    expect(story(acedia)).toContain('acedia/stillness');
    // The national story itself is common to all of them.
    for (const s of [ira, tristitia, acedia]) expect(ids(s)).toContain('national-returns');
  });
});

describe('the night on the ward', () => {
  const imperium = (s: GameState): GameState =>
    applyCallEffects(s, [{ kind: 'setFlag', flag: 'flagMarenDead' }], 'the-ward');

  it('is reported two minutes later, with its own date, Greaves or no Greaves', () => {
    for (const start of [play(fresh(), 15), play(placeCall(fresh(), 'the-rectory'), 15)]) {
      const s = imperium(start);
      expect(ids(play(s, 1))).not.toContain('newsletter-ward');
      const told = play(s, 3);
      const report = mail(told, 'newsletter-ward');
      expect(report?.variant).toBe('ordinary');
      expect(report?.vars).toEqual({ ward: start.calendar.at });
      expect(told.achievements).toContain('the_last_rite');
      expect(eq(told.souls, start.souls)).toBe(true);
    }
  });

  it('keeps that date when the player descends straight after', () => {
    const night = imperium(play(fresh(), 15));
    const back = descend(tick(night, 10).state);
    expect(ids(back)).not.toContain('newsletter-ward'); // the real delay still runs
    const report = mail(play(back, 3), 'newsletter-ward');
    expect(report?.variant).toBe('delayed');
    expect(report?.vars).toEqual({ ward: night.calendar.at });
    expect(report?.sentAt).toBeGreaterThan(back.calendar.at);
  });

  it('is still reported once the Almanac has ceased', () => {
    const ceased = play(reaching(play(fresh(), 15), 5), 8 * 60);
    expect(ids(ceased)).toContain('almanac-last');
    expect(mail(play(imperium(ceased), 3), 'newsletter-ward')?.variant).toBe('notice');
  });

  it('never happens for a call that was missed or answered otherwise', () => {
    const spent: GameState = { ...play(fresh(), 15), callsAnswered: ['the-ward'] };
    const s = play(descend(spent), 30);
    expect(s.wardAt).toBeUndefined();
    expect(ids(s)).not.toContain('newsletter-ward');
  });
});

describe('the gift and the lapse', () => {
  it("lets Father Tom's first letter know that his thanks went ahead of it", () => {
    const base = play(fresh(), 15);
    const first = play(descend(base), 13);
    expect(mail(first, 'fr-tom-1')?.variant).toBeUndefined();
    let menu = enterKatabasis({ ...base, souls: bn(1e9) });
    menu = offerDevotion(menu, 'avaritia', devotionForLevel(2));
    const s = play(commitKatabasis(menu, base.lastTickAt).state, 13);
    expect(ids(s).indexOf('fr-tom-2')).toBeLessThan(ids(s).indexOf('fr-tom-1'));
    expect(mail(s, 'fr-tom-1')?.variant).toBe('after-gift');
  });
});

describe('the catalog', () => {
  it('has no id twice', () => {
    const all = [...EMAIL_DEFS, ...BULLETIN_DEFS].map((d) => d.id);
    expect(new Set(all).size).toBe(all.length);
  });
});
