/**
 * World correspondence (ADR-045): the background letters through which the world is seen to answer the
 * protagonist's reach, as opposed to the story mail and the once-only newsletters of `emails.ts`.
 *
 * This is a table and one rule. A bulletin is news only while the world is within its span of stages
 * (`world.ts`), so a report the world has outrun is never sent. When a letter may be sent, the choice
 * is, in order:
 *   1. the current stage's LEAD, the letter that explains where things now stand (with a brief look
 *      back when the earlier stages went by unreported);
 *   2. otherwise the bulletin whose span closes soonest, so nothing current is starved by newer news;
 *   3. on a tie, the order of this table.
 * At most one is sent per pass, and then a gap of live play must run before the next.
 * No randomness is involved, and nothing here grants or removes a resource.
 *
 * None of it waits on a Sin, a reply, a phone call or whether anything was opened. A bulletin that
 * leans on an earlier letter checks that the letter was received (deleted mail was still received).
 */
import { CIVIL_DAY_MS, civilDaysBetween, civilParts, type CivilMs } from './calendar.js';
import type { GameState, ReceivedEmail, Sin } from './state.js';
import { daysSinceStage, prominentSin, worldStage, type WorldStage } from './world.js';

/**
 * Live play before the next background letter may follow one that was sent. Story mail neither waits
 * for it nor resets it. Longer after an ordinary bulletin than after a lead, so that the letters of one
 * stage are spread over its days (12 minutes is about five hours of the world's time).
 */
export const WORLD_MAIL_GAP_SECONDS = 12 * 60;
/** The gap after a lead or a newsletter: the first news of a new stage is soon followed up. */
export const WORLD_MAIL_LEAD_GAP_SECONDS = 6 * 60;

/** The most background letters that can have accumulated during one descent. */
export const ABSENCE_MAIL_LIMIT = 2;

export interface BulletinDef {
  /** Id, and the key of its copy in the strings catalog. */
  readonly id: string;
  /** Set when Gideon writes it: his later letter closes the replies to an earlier one. */
  readonly person?: 'gideon';
  /** First and last stage at which this is still news, inclusive. */
  readonly stages: readonly [WorldStage, WorldStage];
  /** The letter that explains its stage: sent before anything else once the stage is reached. */
  readonly lead?: true;
  /** Further conditions, evaluated on the letter's own date. */
  readonly requires?: (state: GameState) => boolean;
  /** The copy to send, frozen into the inbox entry. */
  readonly variant: (state: GameState) => string;
  /** Immutable numbers the copy quotes, frozen into the inbox entry. */
  readonly vars?: (state: GameState) => Readonly<Record<string, number>>;
  /** Written to someone who is at home, so never sent into an absence. */
  readonly home?: true;
  /** The publication it belongs to, when that publication can cease. */
  readonly publisher?: 'almanac';
  /** The publication's last notice: no other bulletin of its publisher follows. */
  readonly closes?: true;
}

const entryOf = (state: GameState, id: string): ReceivedEmail | undefined =>
  state.lifetime.inbox.find((e) => e.id === id);
const received = (state: GameState, id: string): boolean => entryOf(state, id) !== undefined;

/** Fictional days since the letter was sent, or -1 if it never arrived. */
function daysSinceMail(state: GameState, id: string): number {
  const e = entryOf(state, id);
  return e === undefined ? -1 : civilDaysBetween(e.sentAt, state.calendar.at);
}

/** Pick a copy by the current stage: the last step whose stage has been reached. */
export function byStage(
  ...steps: readonly (readonly [WorldStage, string])[]
): (state: GameState) => string {
  return (state) => {
    const stage = worldStage(state);
    let key = steps[0]?.[1] ?? 'ordinary';
    for (const [from, k] of steps) if (stage >= from) key = k;
    return key;
  };
}

/** The year of the last county fair already held (it falls in September). */
export function lastFairYear(at: CivilMs): number {
  const { year, month } = civilParts(at);
  return month >= 10 ? year : year - 1;
}

/** Which remedy the state reaches for, and so which one fails (`national-intervention`). */
const REMEDY_BY_SIN: Readonly<Record<Sin, string>> = {
  gula: 'appetite',
  luxuria: 'appetite',
  avaritia: 'appetite',
  tristitia: 'stillness',
  acedia: 'stillness',
  ira: 'violence',
  superbia: 'violence',
  vanagloria: 'balanced',
};

/** A copy with its look back at the earlier stages when `id`, which reported them, never came. */
const orCondensed =
  (...ids: readonly string[]) =>
  (state: GameState): string =>
    ids.some((id) => received(state, id)) ? 'ordinary' : 'condensed';

const always =
  (key: string) =>
  (_state: GameState): string =>
    key;

/** The catalog. Its order is the tie rule: keep a story's instalments in the order they happen. */
export const BULLETIN_DEFS: readonly BulletinDef[] = [
  // ── Home: the household and the Almanac ──
  {
    id: 'gideon-office',
    person: 'gideon',
    stages: [0, 2],
    home: true,
    // Not on the heels of his first.
    requires: (s) => daysSinceMail(s, 'gideon-1') >= 3,
    variant: always('ordinary'),
  },
  {
    id: 'gideon-daniel',
    person: 'gideon',
    stages: [0, 5],
    home: true,
    // Years, by the calendar alone: he was sixteen in the first letter.
    requires: (s) => daysSinceMail(s, 'gideon-office') >= 3 * 365,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    id: 'almanac-fair',
    stages: [0, 3],
    publisher: 'almanac',
    requires: (s) =>
      received(s, 'newsletter-local') &&
      (worldStage(s) >= 2 || lastFairYear(s.calendar.at) >= 2015),
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
    vars: (s) => ({ fairYear: lastFairYear(s.calendar.at) }),
  },

  // ── The region ──
  { id: 'regional-staffing', stages: [1, 1], lead: true, variant: always('ordinary') },
  {
    id: 'gideon-insurer',
    person: 'gideon',
    stages: [1, 2],
    home: true,
    variant: always('ordinary'),
  },

  // ── The country ──
  { id: 'national-returns', stages: [2, 2], lead: true, variant: always('ordinary') },
  {
    id: 'national-inquiry',
    stages: [2, 3],
    variant: (s) => prominentSin(s) ?? 'balanced',
  },
  {
    // A remedy has to be tried for a while before it can be seen to fail.
    id: 'national-intervention',
    stages: [2, 4],
    requires: (s) => daysSinceStage(s, 2) >= 21,
    variant: (s) => {
      const sin = prominentSin(s);
      return sin === null ? 'balanced' : REMEDY_BY_SIN[sin];
    },
  },
  { id: 'parish-pantry', stages: [2, 4], variant: byStage([2, 'ordinary'], [3, 'crisis']) },

  // ── Abroad ──
  { id: 'intl-registry', stages: [3, 3], lead: true, variant: orCondensed('national-returns') },
  { id: 'intl-shipping', stages: [3, 4], variant: always('ordinary') },
  { id: 'intl-hospital', stages: [3, 4], variant: always('ordinary') },
  {
    id: 'national-correction',
    stages: [3, 4],
    requires: (s) => daysSinceStage(s, 2) >= 14,
    variant: always('ordinary'),
  },
  {
    id: 'seismic-followup',
    stages: [3, 5],
    // Only to someone who had the first bulletin, and long enough after for the check to be done.
    requires: (s) =>
      daysSinceMail(s, 'newsletter-seismic') >= 14 &&
      entryOf(s, 'newsletter-seismic')?.variant !== 'corroborated',
    variant: always('ordinary'),
  },
  {
    id: 'almanac-bridge',
    stages: [3, 5],
    publisher: 'almanac',
    requires: (s) => received(s, 'newsletter-local'),
    variant: always('ordinary'),
  },
  {
    id: 'gideon-renewal',
    person: 'gideon',
    stages: [3, 5],
    home: true,
    variant: always('ordinary'),
  },

  // ── Everywhere ──
  {
    id: 'world-settlement',
    stages: [4, 4],
    lead: true,
    variant: orCondensed('intl-registry', 'intl-shipping', 'intl-hospital'),
  },
  { id: 'world-rationing', stages: [4, 5], variant: always('ordinary') },

  // ── After ──
  {
    id: 'civil-registry',
    stages: [5, 5],
    lead: true,
    variant: orCondensed('world-settlement'),
  },
  { id: 'civil-post', stages: [5, 5], variant: always('ordinary') },
  {
    id: 'almanac-last',
    stages: [5, 5],
    publisher: 'almanac',
    closes: true,
    requires: (s) => received(s, 'newsletter-local'),
    variant: always('ordinary'),
  },
];

/** True once a publication has sent its last notice. */
export function publisherClosed(state: GameState, publisher: 'almanac'): boolean {
  return BULLETIN_DEFS.some(
    (d) => d.closes === true && d.publisher === publisher && received(state, d.id),
  );
}

/** The bulletin to send now, or null. `away` excludes letters written to someone at home. */
export function nextBulletin(state: GameState, away = false): BulletinDef | null {
  const stage = worldStage(state);
  let best: BulletinDef | null = null;
  for (const def of BULLETIN_DEFS) {
    if (stage < def.stages[0] || stage > def.stages[1]) continue;
    if (away && def.home === true) continue;
    if (received(state, def.id)) continue;
    if (def.publisher !== undefined && publisherClosed(state, def.publisher)) continue;
    if (def.requires !== undefined && !def.requires(state)) continue;
    if (def.lead === true) return def;
    if (best === null || def.stages[1] < best.stages[1]) best = def;
  }
  return best;
}

/** The inbox entry for a bulletin, its copy and numbers frozen as of `state`. */
function bulletinEntry(state: GameState, def: BulletinDef, now: number): ReceivedEmail {
  return {
    id: def.id,
    receivedAt: now,
    readAt: null,
    sentAt: state.calendar.at,
    variant: def.variant(state),
    ...(def.vars !== undefined ? { vars: def.vars(state) } : {}),
  };
}

const gapAfter = (def: BulletinDef): number =>
  def.lead === true ? WORLD_MAIL_LEAD_GAP_SECONDS : WORLD_MAIL_GAP_SECONDS;

const withMail = (state: GameState, entry: ReceivedEmail, mailGap: number): GameState => ({
  ...state,
  world: { ...state.world, mailGap },
  lifetime: { ...state.lifetime, inbox: [...state.lifetime.inbox, entry] },
});

/** Send the next bulletin if the gap has run out. Same reference when nothing is due. */
export function deliverBulletin(
  state: GameState,
  now: number,
): { state: GameState; delivered: string | null } {
  if (state.world.mailGap > 0) return { state, delivered: null };
  const def = nextBulletin(state);
  if (def === null) return { state, delivered: null };
  return {
    state: withMail(state, bulletinEntry(state, def, now), gapAfter(def)),
    delivered: def.id,
  };
}

/** Where in an absence each letter falls: well inside it, in order, in office hours. */
const ABSENCE_SLOTS = [
  { fraction: 0.35, minutes: 10 * 60 + 40 },
  { fraction: 0.75, minutes: 15 * 60 + 5 },
] as const;

/**
 * The background letters that came while the protagonist was below, dated inside the absence. `state`
 * is as it stood at departure: the world's reach cannot move in the trance, and what the player
 * offered at the allocation menu is not yet known to anyone, so the caller passes the Sin that was
 * prominent at departure (`departure`). Conditions of elapsed time are judged on each letter's own
 * date. A quiet world sends nothing.
 */
export function deliverAbsenceMail(
  state: GameState,
  departure: GameState,
  returnsAt: CivilMs,
  now: number,
): GameState {
  const from = departure.calendar.at;
  let next = state;
  for (const slot of ABSENCE_SLOTS.slice(0, ABSENCE_MAIL_LIMIT)) {
    const day = Math.floor((from + (returnsAt - from) * slot.fraction) / CIVIL_DAY_MS);
    let at = day * CIVIL_DAY_MS + slot.minutes * 60_000;
    // Offices do not write at the weekend.
    const { weekday } = civilParts(at);
    if (weekday === 0) at += CIVIL_DAY_MS;
    if (weekday === 6) at += 2 * CIVIL_DAY_MS;
    const then: GameState = {
      ...departure,
      calendar: { at, carry: 0 },
      lifetime: { ...departure.lifetime, inbox: next.lifetime.inbox },
    };
    const def = nextBulletin(then, true);
    if (def !== null) {
      next = withMail(next, bulletinEntry(then, def, now), gapAfter(def));
    }
  }
  return next;
}
