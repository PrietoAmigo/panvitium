/** The fictional calendar (ADR-044): civil arithmetic, the two places it moves, and what it never touches. */
import { afterEach, describe, expect, it } from 'vitest';
import {
  addCivilMonths,
  advanceCalendar,
  CALENDAR_EPOCH,
  calendarForDescents,
  civilDaysBetween,
  civilParts,
  initialCalendar,
  returnDate,
  SURFACE_SECONDS_PER_DAY,
} from './calendar.js';
import { bn, eq } from './bignum.js';
import { bindSigil, commitKatabasis, enterKatabasis, offerDevotion } from './katabasis.js';
import { createInitialState, type GameState } from './state.js';
import { tick } from './tick.js';

const iso = (at: number): string => new Date(at).toISOString().slice(0, 16);
const civil = (s: string): number => Date.parse(`${s}Z`);
const HOUR = 3600;

/** One descent, straight through, on the real clock `now`. */
const descend = (s: GameState, now = s.lastTickAt): GameState =>
  commitKatabasis(enterKatabasis(s), now).state;

describe('calendar: civil arithmetic', () => {
  it('opens on Thursday 1 January 2015 at nine', () => {
    expect(civilParts(createInitialState('s', 0).calendar.at)).toEqual({
      year: 2015,
      month: 1,
      day: 1,
      weekday: 4,
      hour: 9,
      minute: 0,
    });
  });

  it('adds months over month ends, leap years and year ends', () => {
    expect(iso(addCivilMonths(civil('2015-10-31T09:00'), 4))).toBe('2016-02-29T09:00');
    expect(iso(addCivilMonths(civil('2016-10-31T23:59'), 4))).toBe('2017-02-28T23:59');
    expect(iso(addCivilMonths(civil('2016-02-29T06:00'), 4))).toBe('2016-06-29T06:00');
    expect(iso(addCivilMonths(civil('2015-12-31T12:00'), 4))).toBe('2016-04-30T12:00');
    expect(iso(addCivilMonths(civil('2099-10-31T00:00'), 4))).toBe('2100-02-28T00:00'); // no leap day
  });

  it('counts days by midnights crossed', () => {
    expect(civilDaysBetween(civil('2015-12-31T23:59'), civil('2016-01-01T00:01'))).toBe(1);
    expect(civilDaysBetween(civil('2016-01-01T00:00'), civil('2016-01-01T23:59'))).toBe(0);
  });

  it('agrees over one long advance, many small ones and uneven ones', () => {
    const seconds = 100 * HOUR;
    const once = advanceCalendar(initialCalendar(), seconds);
    let small = initialCalendar();
    for (let i = 0; i < seconds * 10; i += 1) small = advanceCalendar(small, 0.1);
    let uneven = initialCalendar();
    for (let left = seconds, i = 0; left > 0; i += 1) {
      const step = Math.min(left, 0.037 * (1 + (i % 7919)));
      uneven = advanceCalendar(uneven, step);
      left -= step;
    }
    expect(once.at).toBe(CALENDAR_EPOCH + (100 * HOUR * 86_400_000) / SURFACE_SECONDS_PER_DAY);
    expect(Math.abs(small.at - once.at)).toBeLessThanOrEqual(1);
    expect(Math.abs(uneven.at - once.at)).toBeLessThanOrEqual(1);
    expect(Number.isInteger(small.at)).toBe(true);
  });
});

describe('calendar: descents', () => {
  it('returns on the dates of the brief when no surface time intervenes', () => {
    let s = createInitialState('s', 0);
    const returns: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      s = descend(s);
      returns.push(iso(s.calendar.at));
    }
    expect(returns.slice(0, 3)).toEqual([
      '2015-05-01T09:00',
      '2015-09-01T09:00',
      '2016-01-01T09:00',
    ]);
    expect(returns[11]).toBe('2019-01-01T09:00');
    expect(s.calendar.at).toBe(calendarForDescents(12));
  });

  it('keeps going in a very long save: no cap, no loop', () => {
    let s = createInitialState('s', 0);
    for (let i = 0; i < 300; i += 1) s = descend(s);
    expect(iso(s.calendar.at)).toBe('2115-01-01T09:00');
  });

  it('moves only at the commit, and once', () => {
    const base = tick(createInitialState('s', 0), HOUR).state;
    const before = base.calendar;
    let menu = enterKatabasis(base);
    expect(menu.calendar).toEqual(before);
    // Hours in the allocation menu, offerings and bindings add nothing.
    for (let i = 0; i < 50; i += 1) menu = tick(menu, 600).state;
    menu = { ...menu, souls: bn(1000) };
    menu = bindSigil(offerDevotion(menu, 'ira', 200), 48, 10);
    menu = enterKatabasis(menu); // opened again
    expect(menu.calendar).toEqual(before);
    const { state } = commitKatabasis(menu, 9_999_999);
    expect(state.calendar.at).toBe(returnDate(before.at));
    // Leaving the menu without a commit (the state as it was) leaves the date as it was.
    expect(base.calendar).toEqual(before);
  });

  it('pays nothing out and expires nothing for the months below', () => {
    const base: GameState = {
      ...createInitialState('s', 0),
      lastTickAt: 50_000,
      desidia: 40,
    };
    const armed = { ...base.lifetime.emailArmedAt, 'fr-tom-1': 50_000 };
    const s = descend({ ...base, lifetime: { ...base.lifetime, emailArmedAt: armed } }, 60_000);
    expect(eq(s.souls, 0) && eq(s.lifetime.influence, 0) && eq(s.lifetime.gold, 0)).toBe(true);
    expect(s.lifetime.emailArmedAt['fr-tom-1']).toBe(50_000);
    expect(s.lifetime.inbox).toEqual([]);
    expect(s.desidia).toBe(40);
    expect(s.startedAt).toBe(0);
    expect(s.lastTickAt).toBe(60_000); // the runtime score reads the real clock alone
  });
});

describe('calendar: surface time', () => {
  it('runs a day an hour of play, and at the hastened pace under Desidia', () => {
    const s = createInitialState('s', 0);
    expect(tick(s, HOUR).state.calendar.at - s.calendar.at).toBe(86_400_000);
    const hasty = tick({ ...s, desidia: 1e9, desidiaActive: true }, 10).state;
    expect(hasty.calendar.at - s.calendar.at).toBeGreaterThan(10 * 24_000);
    expect(hasty.lastTickAt).toBe(10_000);
  });

  it("stands still in Astiwihad's stillness", () => {
    const s = createInitialState('s', 0);
    const held: GameState = { ...s, lifetime: { ...s.lifetime, invocations: { astiwihad: 1 } } };
    expect(tick(held, HOUR).state.calendar).toEqual(s.calendar);
  });

  it('does not follow a host clock wound back between ticks', () => {
    const s = tick(createInitialState('s', 5_000_000), 100).state;
    const back = tick({ ...s, lastTickAt: 1_000 }, 100).state;
    expect(back.calendar.at).toBe(s.calendar.at + 100 * 24_000);
  });
});

describe('calendar: the host time zone', () => {
  const home = process.env.TZ;
  afterEach(() => {
    if (home === undefined) delete process.env.TZ;
    else process.env.TZ = home;
  });

  it('never matters, daylight saving included', () => {
    const run = (tz: string): string[] => {
      process.env.TZ = tz;
      let s = createInitialState('s', 0);
      const out: string[] = [String(new Date(2015, 6, 1).getTimezoneOffset())];
      for (let i = 0; i < 4; i += 1) {
        s = descend(tick(s, 1234.5).state);
        out.push(iso(s.calendar.at), JSON.stringify(civilParts(s.calendar.at)));
      }
      return out;
    };
    const runs = ['UTC', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland'].map(run);
    expect(new Set(runs.map((r) => r[0])).size).toBe(4); // the zones really were in force
    for (const r of runs) expect(r.slice(1)).toEqual((runs[0] as string[]).slice(1));
  });
});
