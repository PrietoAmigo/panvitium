/** Every email the sim can send, in every copy it can choose (05, ADR-044, ADR-045). */
import { describe, expect, it } from 'vitest';
import {
  bn,
  BULLETIN_DEFS,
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
import { ARCHIVED_VARIANT, mailArchive } from './strings.mail.archive.js';
import { worldMail, type WorldMail } from './strings.mail.js';

const DAY = 86_400_000;
const DEFS = [...EMAIL_DEFS, ...BULLETIN_DEFS];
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

/** The twelve newsletters that were rewritten, and the ward report. */
const ORIGINALS = [
  'newsletter-local',
  'newsletter-broker',
  'newsletter-charity',
  'newsletter-wealth',
  'newsletter-seismic',
  'newsletter-markets',
  'newsletter-class-action',
  'newsletter-health',
  'newsletter-attention',
  'newsletter-outrage',
  'newsletter-crime',
  'newsletter-discipline',
  'newsletter-ward',
] as const;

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

  it('gives every one of the originals at least two texts with subjects of their own', () => {
    for (const id of ORIGINALS) {
      const copies = Object.values((worldMail as Record<string, WorldMail>)[id]?.copies ?? {});
      expect(copies.length, id).toBeGreaterThanOrEqual(2);
      expect(new Set(copies.map((c) => c.subject)).size, id).toBe(copies.length);
      // None of them is the text it replaced.
      for (const c of copies) expect(c.body, id).not.toBe(mailArchive[id]?.body);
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
        // A level crossing, a shop counter and a stage of life are plain English.
        const plain = /level crossing|at the counter|stage of their affairs/g;
        expect(text.replace(plain, ''), where).not.toMatch(machinery);
        expect(c.subject.length, where).toBeLessThanOrEqual(48);
      }
    }
  });

  it('keeps the ward secret: no names, no cause, and only the paper of the county', () => {
    const { copies } = worldMail['newsletter-ward'];
    for (const c of Object.values(copies)) {
      expect(c.body).not.toMatch(/Maren|Holt|Stahl|Emil|Clare|Ashby|demon|possess|exorcis/i);
      expect(c.body).not.toMatch(/last night|vigil|on Sunday|tonight/i);
      expect(c.body).toContain('{ward|when}');
    }
  });

  it("fixes the year of Clare Ashby's exorcism, and keeps Reuben's acrostics", () => {
    expect(renderMail(got('fr-greaves-1')).body).toContain('In the autumn of 1995');
    expect(renderMail(got('fr-greaves-1')).body).toContain('Clare was seventeen');
    const initials = (id: string): string =>
      renderMail(got(id))
        .body.split('\n')[0]!
        .split(/(?<=[.?!])\s+/)
        .map((s) => s[0])
        .join('');
    expect(initials('reuben-1')).toBe('KATABASIS');
    expect(initials('reuben-2')).toBe('OBSIDIAN');
  });
});

describe('rendering an entry', () => {
  it('quotes the frozen numbers and never the present', () => {
    const ward = Date.UTC(2015, 2, 3, 2, 10);
    const e = { ...got('newsletter-ward', ward, 'delayed'), vars: { ward } };
    expect(renderMail(e).body).toContain('In the small hours of Tuesday 3 March 2015, on the');
    const fair = { ...got('almanac-fair', ward, 'ordinary'), vars: { fairYear: 2016 } };
    expect(renderMail(fair).subject).toBe('The 2016 fair, and a modest squash');
  });

  it('keeps the words of mail delivered before the rewrite', () => {
    for (const id of Object.keys(mailArchive)) {
      const m = renderMail(got(id, CALENDAR_EPOCH, ARCHIVED_VARIANT));
      expect(m.body).toBe(mailArchive[id]?.body);
      expect(m.from).toBe(mailCatalog[id]?.from);
    }
    expect(renderMail(got('newsletter-local', 0, 'v15')).subject).toBe(
      'Fair results, a record squash, and a note on the footbridge',
    );
    // An old letter whose text never changed has no copy in the archive, and reads as it does now.
    expect(renderMail(got('gideon-1', 0, 'v15'))).toEqual(renderMail(got('gideon-1')));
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
