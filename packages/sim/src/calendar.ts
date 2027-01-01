/**
 * The fictional calendar (ADR-044): the date it is in the game's world, kept apart from every clock
 * the simulation runs on.
 *
 * A date here is a plain integer: "civil milliseconds", the milliseconds since 1970-01-01 of the
 * game's own local civil time, read as if that place had no time zone and no daylight saving. The
 * proleptic UTC arithmetic of the platform's `Date` is used for the conversion alone, so a date never
 * depends on the player's wall clock, locale, time zone or DST.
 *
 * Three clocks, never mixed:
 *   - `lastTickAt` / `startedAt` (real, wall-clock): ticks, email delays, the offline anchor, saves,
 *     sync and the runtime score.
 *   - game time (`simDelta`): production, buffs, cooldowns, the account's age.
 *   - this calendar: what the world would write at the top of a letter. It is presentation and story
 *     gating only. Nothing in the economy reads it, so a four-month absence pays nothing out and
 *     expires nothing.
 *
 * It moves in exactly two places: the tick (`advanceCalendar`, by the surface time simulated) and the
 * successful commit of a descent (`calendarAfterDescent`, once). It never runs backwards.
 */

/** A date and time in the game's world, in civil milliseconds (see the module note). */
export type CivilMs = number;

/** When every new game opens: Thursday 1 January 2015, 09:00. */
export const CALENDAR_EPOCH: CivilMs = Date.UTC(2015, 0, 1, 9, 0, 0, 0);

/** Calendar months a completed Katabasis takes (00 §5: the trance "lasts months"). */
export const MONTHS_PER_DESCENT = 4;

/** Seconds of surface simulation that make one fictional day. */
export const SURFACE_SECONDS_PER_DAY = 60 * 60;

export const CIVIL_DAY_MS = 86_400_000;

/** Fictional milliseconds per second of surface simulation (24 000 at an hour a day). */
const CIVIL_MS_PER_SECOND = CIVIL_DAY_MS / SURFACE_SECONDS_PER_DAY;

/** Float slack when splitting off whole milliseconds, so 0.1 s steps never lag one long step. */
const CARRY_EPSILON = 1e-6;

/** The persisted calendar. */
export interface CalendarState {
  /** The current date, in whole civil milliseconds. */
  readonly at: CivilMs;
  /** The fraction of a millisecond not yet moved into `at`, carried so no time is rounded away. */
  readonly carry: number;
}

/** A new game's calendar. */
export function initialCalendar(): CalendarState {
  return { at: CALENDAR_EPOCH, carry: 0 };
}

/** The parts of a civil date (month is 1 to 12, weekday 0 is Sunday). */
export interface CivilParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number;
  readonly hour: number;
  readonly minute: number;
}

export function civilParts(at: CivilMs): CivilParts {
  const d = new Date(at);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

/** Midnight at the start of the civil day `at` falls in. */
export function startOfCivilDay(at: CivilMs): CivilMs {
  return Math.floor(at / CIVIL_DAY_MS) * CIVIL_DAY_MS;
}

/** Whole civil days from `from` to `to`, counting midnights crossed (0 on the same date). */
export function civilDaysBetween(from: CivilMs, to: CivilMs): number {
  return Math.round((startOfCivilDay(to) - startOfCivilDay(from)) / CIVIL_DAY_MS);
}

/**
 * Add calendar months, keeping the time of day. A day the target month does not have becomes that
 * month's last (31 October + 4 months = 28 February, or the 29th in a leap year).
 */
export function addCivilMonths(at: CivilMs, months: number): CivilMs {
  const d = new Date(at);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1);
  const f = new Date(first);
  const lastDay = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  const day = Math.min(d.getUTCDate(), lastDay);
  return first + (day - 1) * CIVIL_DAY_MS + (at - startOfCivilDay(at));
}

/**
 * Move the calendar by `seconds` of surface simulation. Exact over any split of the same span: whole
 * milliseconds go into `at` and the fraction is carried.
 */
export function advanceCalendar(calendar: CalendarState, seconds: number): CalendarState {
  if (!(seconds > 0)) return calendar;
  const total = calendar.carry + seconds * CIVIL_MS_PER_SECOND;
  const whole = Math.floor(total + CARRY_EPSILON);
  return { at: calendar.at + whole, carry: Math.max(0, total - whole) };
}

/** The date on which a descent begun at `at` ends. */
export function returnDate(at: CivilMs): CivilMs {
  return addCivilMonths(at, MONTHS_PER_DESCENT);
}

/** The calendar on the far side of one completed descent. */
export function calendarAfterDescent(calendar: CalendarState): CalendarState {
  return { ...calendar, at: returnDate(calendar.at) };
}

/**
 * The earliest date a game with `descents` completed Katabases can have reached: the opening date and
 * the absences alone. The seed for a save older than the calendar, whose surface time was never
 * recorded in fictional days.
 */
export function calendarForDescents(descents: number): CivilMs {
  const n = Number.isFinite(descents) ? Math.max(0, Math.floor(descents)) : 0;
  return addCivilMonths(CALENDAR_EPOCH, n * MONTHS_PER_DESCENT);
}

/** The year of the last county fair already held (it falls in September). */
export function lastFairYear(at: CivilMs): number {
  const { year, month } = civilParts(at);
  return month >= 10 ? year : year - 1;
}
