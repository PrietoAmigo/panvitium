/** World correspondence (ADR-045): what is sent, when, in which copy, and what never happens. */
import { describe, expect, it } from 'vitest';
import { bn, eq } from './bignum.js';
import {
  BULLETIN_DEFS,
  lastFairYear,
  nextBulletin,
  WORLD_MAIL_GAP_SECONDS,
  WORLD_MAIL_NEWSLETTER_GAP_SECONDS,
} from './bulletins.js';
import { applyCallEffects } from './callBuffs.js';
import { civilParts } from './calendar.js';
import { deleteEmail, deliverEmails, EMAIL_DEFS, emailReplyClosed } from './emails.js';
import { commitKatabasis, enterKatabasis } from './katabasis.js';
import { placeCall } from './phone.js';
import { devotionForLevel } from './progression.js';
import { createInitialState, SINS, type GameState, type ReceivedEmail, type Sin } from './state.js';
import { tick } from './tick.js';
import { WORLD_STAGE_REACH } from './world.js';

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

  it('sends one at a time and keeps its distance', () => {
    let s = play(fresh(), 15); // the Almanac's first number is out of the way
    expect(bulletins(play(reaching(s, 1), 1))).toEqual(['gideon-insurer']);
    s = reaching(s, 5);
    let last = -Infinity;
    for (let i = 0; i < 90 * 6; i += 1) {
      const r = tick(s, 10);
      const sent = r.emailsDelivered.filter((id) => BULLETIN_IDS.has(id));
      expect(sent.length).toBeLessThanOrEqual(1);
      if (sent.length > 0) {
        expect(i * 10 - last).toBeGreaterThanOrEqual(WORLD_MAIL_GAP_SECONDS);
        last = i * 10;
      }
      s = r.state;
    }
    expect(bulletins(s)).toEqual(['almanac-bridge', 'gideon-renewal', 'almanac-last']);
    expect(WORLD_MAIL_GAP_SECONDS).toBeGreaterThan(WORLD_MAIL_NEWSLETTER_GAP_SECONDS);
  });

  it('never reports late a stage that was passed over', () => {
    const s = play(reaching(play(fresh(), 15), 4), 6 * 60);
    expect(bulletins(s)).toEqual(['almanac-bridge', 'gideon-renewal']);
  });

  it('starves nothing: every eligible bulletin comes while its stage lasts', () => {
    const s = play(reaching(play(fresh(), 15), 3), 12 * 60);
    expect(nextBulletin(s)).toBeNull();
    expect(new Set(bulletins(s)).size).toBe(bulletins(s).length);
  });

  it('needs no particular Sin: every bulletin can come with no Devotion at all', () => {
    let s = play(fresh(), 15);
    for (const stage of [1, 2, 3, 4, 5]) s = play(reaching(s, stage), 40);
    expect(new Set(bulletins(s))).toEqual(BULLETIN_IDS);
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
    const s = { ...reaching(fresh(), 3), playSeconds: 360, world: { stageAt: {}, mailGap: 1e6 } };
    expect(deliverEmails(s, 0).delivered).toContain('newsletter-local');
    const sins = sinAt(s, Object.fromEntries(SINS.map((sin) => [sin, 1])));
    expect(deliverEmails(sins, 0).delivered).toContain('bishop-crane');
  });
});

describe('bulletins: the letters of an absence', () => {
  it('sends at most two, dated inside it, in order, on working days', () => {
    const before = reaching(play(fresh(), 15), 5);
    const after = descend(before);
    // Not the parish's word on the souls claimed, which is story mail and waits for the tick.
    const added = after.lifetime.inbox.slice(before.lifetime.inbox.length);
    expect(added.map((e) => e.id)).toEqual(['almanac-bridge', 'almanac-last']);
    let last = before.calendar.at;
    for (const e of added) {
      expect(e.sentAt).toBeGreaterThan(last);
      expect(e.sentAt).toBeLessThan(after.calendar.at);
      expect([0, 6]).not.toContain(civilParts(e.sentAt).weekday);
      expect(e.readAt).toBeNull();
      last = e.sentAt;
    }
    // Nothing more until the gap has run.
    expect(bulletins(tick(after, 10).state)).toEqual(bulletins(after));
  });

  it('sends none when nothing was afoot: a descent owes nobody a letter', () => {
    expect(ids(descend(play(fresh(), 15)))).toEqual(['newsletter-local']);
  });

  it('never sends into an absence what was written to someone at home', () => {
    const before = reaching(play(fresh(), 15), 1);
    expect(nextBulletin(before)?.id).toBe('gideon-insurer');
    expect(ids(descend(before))).toEqual(ids(before));
  });
});

describe('bulletins: history is fixed at delivery', () => {
  it('keeps date, copy and numbers through years, stages and a change of Sin', () => {
    let s = play(reaching(play(fresh(), 31), 2), 30);
    const kept = s.lifetime.inbox;
    expect(mail(s, 'almanac-fair')).toMatchObject({ vars: { fairYear: 2014 } });
    expect(mail(s, 'almanac-fairground')).toMatchObject({ variant: 'ordinary' });
    s = sinAt(reaching(s, 5), { tristitia: 4 });
    for (let i = 0; i < 6; i += 1) s = descend(play(s, 5));
    s = deleteEmail(s, 'almanac-fairground');
    for (const [i, e] of kept.entries()) {
      const now = s.lifetime.inbox[i] as ReceivedEmail;
      expect({ ...now, deleted: undefined }).toEqual({ ...e, deleted: undefined });
    }
  });

  it('never sends again what was deleted unread', () => {
    let s = play(reaching(play(fresh(), 15), 2), 20);
    s = deleteEmail(s, 'gideon-insurer');
    s = deleteEmail(s, 'almanac-fairground');
    s = play(s, 120);
    expect(ids(s).filter((id) => id === 'gideon-insurer')).toHaveLength(1);
    expect(ids(s).filter((id) => id === 'almanac-fairground')).toHaveLength(1);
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
    expect(nextBulletin(early)?.id).toBe('gideon-renewal');
    expect(BULLETIN_DEFS.find((d) => d.id === 'almanac-last')?.requires?.(early)).toBe(false);
  });

  it('tells of the fairground whether or not the glad fair was ever printed', () => {
    const both = play(reaching(play(fresh(), 31), 2), 30);
    expect(ids(both)).toEqual(expect.arrayContaining(['almanac-fair', 'almanac-fairground']));
    // Reached before the half hour: the glad number is then never sent after it.
    const early = play(reaching(play(fresh(), 7), 2), 60);
    expect(ids(early)).toContain('almanac-fairground');
    expect(ids(early)).not.toContain('almanac-fair');
  });

  it('keeps every background letter six minutes from an Almanac', () => {
    let s = reaching(fresh(), 1);
    const at: Record<string, number> = {};
    for (let i = 0; i < 90 * 6; i += 1) {
      const r = tick(s, 10);
      for (const id of r.emailsDelivered) at[id] = i * 10;
      s = r.state;
    }
    expect(at['newsletter-local']).toBeGreaterThanOrEqual(6 * 60 - 10);
    expect(at['almanac-fair']).toBeGreaterThanOrEqual(30 * 60 - 10);
    for (const ward of [play(fresh(), 7), play(fresh(), 31)]) {
      const told = tick({ ...ward, world: { ...ward.world, mailGap: 0 }, flagMarenDead: true }, 10);
      let r = told;
      while (!r.emailsDelivered.includes('newsletter-ward')) r = tick(r.state, 10);
      expect(r.state.world.mailGap).toBeGreaterThan(WORLD_MAIL_NEWSLETTER_GAP_SECONDS - 60);
    }
  });

  it('closes the replies to an earlier letter of his, as any later letter does', () => {
    let s = play(descend(play(fresh(), 15)), 5);
    expect(emailReplyClosed(s, 'gideon-1')).toBe(false);
    s = play(reaching(s, 1), 30);
    expect(ids(s)).toContain('gideon-insurer');
    expect(emailReplyClosed(s, 'gideon-1')).toBe(true);
  });

  it('names the fair that has been held', () => {
    expect(lastFairYear(Date.UTC(2015, 8, 30))).toBe(2014);
    expect(lastFairYear(Date.UTC(2015, 9, 1))).toBe(2015);
    expect(lastFairYear(Date.UTC(2018, 0, 1))).toBe(2017);
  });
});

describe('time played', () => {
  it('counts live seconds, a descent in progress included, and carries across lifetimes', () => {
    const s = play(fresh(), 2);
    expect(s.playSeconds).toBeCloseTo(120, 6);
    const below = tick(enterKatabasis(s), 10).state;
    expect(below.playSeconds).toBeCloseTo(130, 6);
    expect(commitKatabasis(below, below.lastTickAt).state.playSeconds).toBeCloseTo(130, 6);
  });
});

describe('the night on the ward', () => {
  const imperium = (s: GameState): GameState =>
    applyCallEffects(s, [{ kind: 'setFlag', flag: 'flagMarenDead' }], 'the-ward');

  it('is reported a minute later, with its own date, Greaves or no Greaves', () => {
    for (const start of [play(fresh(), 15), play(placeCall(fresh(), 'the-rectory'), 15)]) {
      const s = imperium(start);
      expect(ids(tick(s, 10).state)).not.toContain('newsletter-ward');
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
    expect(report?.variant).toBe('ordinary');
    expect(report?.vars).toEqual({ ward: night.calendar.at });
    expect(report?.sentAt).toBeGreaterThan(back.calendar.at);
  });

  it('is still reported once the Almanac has ceased', () => {
    const ceased = play(reaching(play(fresh(), 15), 5), 8 * 60);
    expect(ids(ceased)).toContain('almanac-last');
    expect(mail(play(imperium(ceased), 3), 'newsletter-ward')?.variant).toBe('ordinary');
  });

  it('never happens for a call that was missed or answered otherwise', () => {
    const spent: GameState = { ...play(fresh(), 15), callsAnswered: ['the-ward'] };
    const s = play(descend(spent), 30);
    expect(s.wardAt).toBeUndefined();
    expect(ids(s)).not.toContain('newsletter-ward');
  });
});

describe('the catalog', () => {
  it('has no id twice', () => {
    const all = [...EMAIL_DEFS, ...BULLETIN_DEFS].map((d) => d.id);
    expect(new Set(all).size).toBe(all.length);
  });
});
