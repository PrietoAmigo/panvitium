/** Every email the sim can send, in every copy it can choose (05, ADR-044, ADR-045). */
import { describe, expect, it } from 'vitest';
import {
  bn,
  CALENDAR_EPOCH,
  createInitialState,
  devotionForLevel,
  EMAIL_DEFS,
  SINS,
  WORLD_STAGE_REACH,
  type GameState,
  type ReceivedEmail,
} from '@panvitium/sim';
import {
  civilClock,
  civilDateTime,
  civilLongDate,
  civilMonth,
  civilRowDate,
  civilWhen,
} from './civil-date.js';
import { mailCatalog, renderMail } from './mail.js';
import { mailArchive } from './strings.mail.archive.js';
import { worldMail, type MailCopy, type WorldMail } from './strings.mail.js';

const DAY = 86_400_000;
const DEFS = EMAIL_DEFS;
const DEF_IDS = DEFS.map((d) => d.id);
const got = (id: string, sentAt = CALENDAR_EPOCH, variant?: string): ReceivedEmail => ({
  id,
  receivedAt: 0,
  readAt: null,
  sentAt,
  ...(variant !== undefined ? { variant } : {}),
});

/** Worlds that between them make every variant function give every answer it has. */
function* worlds(): Generator<GameState> {
  const base = createInitialState('s', 0);
  const inboxes = [[], DEF_IDS.filter((id) => id !== 'almanac-last').map((id) => got(id))];
  inboxes.push([got('almanac-last')]);
  for (const reach of WORLD_STAGE_REACH) {
    for (const sin of [null, ...SINS]) {
      for (const inbox of inboxes) {
        for (const days of [0, 180, 4 * 365]) {
          yield {
            ...base,
            totalSoulsObtained: bn(reach),
            wardAt: CALENDAR_EPOCH,
            calendar: { at: CALENDAR_EPOCH + days * DAY, carry: 0 },
            devotion:
              sin === null ? base.devotion : { ...base.devotion, [sin]: devotionForLevel(1) },
            lifetime: { ...base.lifetime, inbox },
          };
        }
      }
    }
  }
}

/** Every (id, variant) the sim can choose, with an entry that carries its numbers. */
const chosen = new Map<string, ReceivedEmail>();
for (const s of worlds()) {
  for (const d of DEFS) {
    const variant = d.variant?.(s);
    const key = `${d.id}/${variant ?? ''}`;
    if (!chosen.has(key)) {
      const vars = d.vars?.(s);
      chosen.set(key, {
        ...got(d.id, s.calendar.at, variant),
        ...(vars !== undefined ? { vars } : {}),
      });
    }
  }
}

describe('the mail catalog', () => {
  it('has an entry for every id the sim sends, and sends every entry it has', () => {
    expect(Object.keys(mailCatalog).sort()).toEqual([...DEF_IDS].sort());
  });

  it('has a copy for every variant the sim can choose, and no copy it cannot', () => {
    const reachable = new Map<string, Set<string>>();
    for (const e of chosen.values()) {
      if (e.variant === undefined) continue;
      expect(mailCatalog[e.id]?.copies?.[e.variant], `${e.id}/${e.variant}`).toBeDefined();
      reachable.set(e.id, (reachable.get(e.id) ?? new Set()).add(e.variant));
    }
    for (const [id, entry] of Object.entries(mailCatalog)) {
      expect([...(reachable.get(id) ?? [])].sort(), id).toEqual(
        Object.keys(entry?.copies ?? {}).sort(),
      );
    }
  });

  it('renders each of them whole: sender, address, subject, body, nothing left to fill', () => {
    for (const [key, e] of chosen) {
      const m = renderMail(e);
      expect(m.addr, key).toMatch(/^[\w.]+@[\w.-]+\.\w+$/);
      expect(m.subject.trim().length, key).toBeGreaterThan(5);
      expect(m.body.trim().length, key).toBeGreaterThan(20);
      expect(`${m.from}${m.subject}${m.body}`, key).not.toMatch(
        /[{}]|undefined|\bNaN\b|TODO|lorem/,
      );
    }
  });

  it('sends nothing the archive holds', () => {
    // A copy kept only for the replies it was sent with has the words of the present one, and one
    // kept only for its subject has the present body.
    const words = (c: { subject: string; body: string }) => `${c.subject}\n${c.body}`;
    const superseded = Object.values(mailArchive).flatMap((ids) =>
      Object.values(ids ?? {})
        .filter((c) => c !== undefined && c.replies === undefined)
        .map((c) => words(c as MailCopy)),
    );
    expect(superseded.length).toBeGreaterThan(0);
    for (const e of chosen.values()) {
      const copy = mailCatalog[e.id]?.copies?.[e.variant ?? ''];
      expect(superseded, e.id).not.toContain(words(copy ?? renderMail(e)));
    }
  });

  it('keeps to the house rules in every world letter, archived ones aside', () => {
    const hidden =
      /\b(vibrat\w*|frequenc\w*|waves?|waving|fields?|energ\w+|modes?|resonan\w*|resonat\w*|amplitudes?|oscillat\w*|spectr\w+)\b/i;
    const machinery = /\b(tiers?|levels?|counters?|stages?|devotion|reprobates?|katabas\w+)\b/i;
    for (const [id, m] of Object.entries(worldMail as Record<string, WorldMail>)) {
      for (const [key, c] of Object.entries(m.copies)) {
        const text = `${c.subject}\n${c.body}`;
        const where = `${id}/${key}`;
        expect(text, where).not.toMatch(/[\u2013\u2014]/);
        expect(text, where).not.toMatch(hidden);
        expect(text, where).not.toMatch(machinery);
        expect(c.subject.length, where).toBeLessThanOrEqual(48);
      }
    }
  });

  it('keeps the ward secret: no names, no cause, and not from the paper of the county', () => {
    const { copies, from } = worldMail['newsletter-ward'];
    expect(from).not.toContain('Almanac');
    for (const c of Object.values(copies)) {
      expect(c.body).not.toMatch(/Maren|Holt|Stahl|Emil|Clare|Ashby|demon|possess|exorcis/i);
      expect(c.body).not.toMatch(/last night|vigil|on Sunday|tonight/i);
      expect(c.body).toContain('{ward|when}');
    }
  });

  it("fixes the year of Clare Ashby's exorcism", () => {
    expect(renderMail(got('fr-greaves-1')).body).toContain('In the autumn of 1995');
    expect(renderMail(got('fr-greaves-1')).body).toContain('Clare was seventeen');
  });

  it("spells the acrostic of Reuben's third letter, in one unbroken block", () => {
    const [block, signature, ...rest] = renderMail(got('reuben-3')).body.split('\n');
    expect(signature).toBe('Reuben Marsh');
    expect(rest).toEqual([]);
    const spelt = (block as string).split(/(?<=[.?!])\s+/).map((s) => s[0]);
    expect(spelt.join('')).toBe('SAMEBLOOD');
  });

  it('tells how the curse is lifted in both forms of his third letter', () => {
    for (const id of ['fausto-3-foe', 'fausto-3-friend'])
      expect(renderMail(got(id)).body, id).toMatch(
        /maledictus esto\..* Quamdiu haec verba manent, manet maledictio\./,
      );
  });

  it('never has Reuben name the altar or the other one', () => {
    for (const id of ['reuben-1', 'reuben-2', 'reuben-3', 'reuben-4']) {
      expect(renderMail(got(id)).body, id).not.toMatch(/altar|fausto|cescru/i);
    }
  });
});

describe('rendering an entry', () => {
  it('quotes the frozen numbers and never the present', () => {
    const ward = Date.UTC(2015, 2, 3, 2, 10);
    const e = { ...got('newsletter-ward', ward, 'ordinary'), vars: { ward } };
    expect(renderMail(e).body).toContain('In the small hours of Tuesday 3 March 2015, a nurse');
    const fair = { ...got('almanac-fair', ward, 'retitled'), vars: { fairYear: 2016 } };
    expect(renderMail(fair).body).toContain('The results of the 2016 county fair');
  });

  it('keeps the words of mail delivered before a rewrite', () => {
    for (const [variant, ids] of Object.entries(mailArchive)) {
      for (const [id, copy] of Object.entries(ids ?? {})) {
        const m = renderMail(got(id, CALENDAR_EPOCH, variant));
        expect(m.body, `${variant}/${id}`).toBe(copy?.body);
        expect(m.subject, `${variant}/${id}`).toBe(copy?.subject);
        expect(m.from).toBe(copy?.from ?? mailCatalog[id]?.from);
        // The ward was the Almanac's news until ADR-048, and what it printed stays its own.
        if (id === 'newsletter-ward') expect(m.from).toBe('The Riverside Almanac');
      }
    }
    expect(renderMail(got('newsletter-local', 0, 'v15')).subject).toBe(
      'Fair results, a record squash, and a note on the footbridge',
    );
    // An old letter whose text never changed has no copy in the archive, and reads as it does now.
    expect(renderMail(got('fr-tom-1', 0, 'v15'))).toEqual(renderMail(got('fr-tom-1')));
  });

  it('keeps the replies a letter was sent with, answered or not', () => {
    const texts = (id: string, variant?: string) =>
      renderMail(got(id, 0, variant)).replies.map((r) => r.text);
    expect(texts('fr-stahl-2')).toEqual([]);
    for (const v of ['v15', 'v16', 'v17']) {
      expect(texts('fr-stahl-2', v), v).toEqual(['this is just the beginning']);
    }
    // The threat answered his first letter up to v19, and answers his second since.
    expect(texts('fausto-1')).toEqual([]);
    expect(texts('fausto-1', 'v19')).toEqual(['I will end your lineage.']);
    expect(texts('fausto-2')).toEqual(['Voy a decapitar tu linaje.']);
    for (const v of ['v17', 'v19']) expect(texts('fausto-2', v), v).toEqual([]);
    // Reuben's second offered the meeting too. What a reply does is keyed to its place, so that stays.
    expect(texts('reuben-2')).toHaveLength(1);
    for (const v of ['v16', 'v19']) {
      expect(texts('reuben-2', v), v).toEqual([
        texts('reuben-2')[0],
        "You're right about everything, let's meet and I'll explain.",
      ]);
    }
    expect(texts('gideon-4', 'v17')).toEqual(['I forget how clever i can be']);
  });

  it('degrades quietly for an id or a copy it does not know', () => {
    expect(renderMail(got('no-such-mail')).subject).toBe('no-such-mail');
    expect(renderMail(got('newsletter-local', 0, 'lost')).body.length).toBeGreaterThan(20);
  });
});

describe('writing the date', () => {
  const at = Date.UTC(2016, 1, 29, 9, 5);

  it('is the same words everywhere', () => {
    expect(civilDateTime(at)).toBe('Mon 29 Feb 2016, 09:05');
    expect(civilLongDate(at)).toBe('Monday 29 February 2016');
    expect(civilMonth(at)).toBe('February 2016');
    expect(civilClock(at)).toBe('09:05');
  });

  it('names the part of the day', () => {
    const hours = [0, 5, 12, 18, 22].map((h) => civilWhen(Date.UTC(2016, 0, 1, h)).split(' of')[0]);
    expect(hours).toEqual([
      'In the small hours',
      'On the morning',
      'On the afternoon',
      'On the evening',
      'Late on the night',
    ]);
  });

  it('compares today and yesterday on the calendar of the game, year ends included', () => {
    const newYear = Date.UTC(2016, 0, 1, 0, 30);
    expect(civilRowDate(newYear, newYear + 3_600_000)).toBe('Today 00:30');
    expect(civilRowDate(newYear - 3_600_000, newYear)).toBe('Yesterday');
    expect(civilRowDate(newYear - 2 * DAY, newYear)).toBe('30 Dec 2015');
    expect(civilRowDate(newYear, newYear, true)).toBe('January 2016');
  });
});
