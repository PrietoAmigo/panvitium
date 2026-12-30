/**
 * Writing the fictional date (ADR-044). Everything here reads civil milliseconds (`calendar.ts` in the
 * sim) and nothing else: no host clock, locale or time zone, so the same letter carries the same date
 * on every machine. English, day first, in keeping with the rest of the copy; a locale would supply
 * its own version of this module (ADR-020).
 */
import { civilDaysBetween, civilParts, type CivilMs } from '@panvitium/sim';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const weekdayName = (at: CivilMs): string => WEEKDAYS[civilParts(at).weekday] as string;
const monthName = (at: CivilMs): string => MONTHS[civilParts(at).month - 1] as string;
const pad = (n: number): string => String(n).padStart(2, '0');

/** "09:40" */
export function civilClock(at: CivilMs): string {
  const { hour, minute } = civilParts(at);
  return `${pad(hour)}:${pad(minute)}`;
}

/** "3 Mar 2015" */
export function civilShortDate(at: CivilMs): string {
  const { day, year } = civilParts(at);
  return `${day} ${monthName(at).slice(0, 3)} ${year}`;
}

/** "Tue 3 Mar 2015, 09:40" */
export function civilDateTime(at: CivilMs): string {
  return `${weekdayName(at).slice(0, 3)} ${civilShortDate(at)}, ${civilClock(at)}`;
}

/** "March 2015", for a date known only to the month. */
export function civilMonth(at: CivilMs): string {
  return `${monthName(at)} ${civilParts(at).year}`;
}

/** "Tuesday 3 March 2015", for prose. */
export function civilLongDate(at: CivilMs): string {
  const { day, year } = civilParts(at);
  return `${weekdayName(at)} ${day} ${monthName(at)} ${year}`;
}

/** "In the small hours of Tuesday 3 March 2015", to open a sentence about an event. */
export function civilWhen(at: CivilMs): string {
  const { hour } = civilParts(at);
  const part =
    hour < 5
      ? 'In the small hours of'
      : hour < 12
        ? 'On the morning of'
        : hour < 18
          ? 'On the afternoon of'
          : hour < 22
            ? 'On the evening of'
            : 'Late on the night of';
  return `${part} ${civilLongDate(at)}`;
}

/**
 * The date as an inbox row shows it, relative to `today`, itself a fictional date: the time for mail
 * of the same day, "Yesterday", and otherwise the date with its year. Mail dated only approximately
 * (from a save older than the calendar) shows its month.
 */
export function civilRowDate(at: CivilMs, today: CivilMs, approx = false): string {
  if (approx) return civilMonth(at);
  const days = civilDaysBetween(at, today);
  if (days === 0) return `Today ${civilClock(at)}`;
  if (days === 1) return 'Yesterday';
  return civilShortDate(at);
}
