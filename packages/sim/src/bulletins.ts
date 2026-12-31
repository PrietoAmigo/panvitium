/**
 * World correspondence (ADR-045, cut down by ADR-046): the background letters through which the world
 * is seen to answer the protagonist's reach, as opposed to the story mail and newsletters of
 * `emails.ts`. They come from the Riverside Almanac and from Gideon.
 *
 * This is a table and one rule. A bulletin is news only while the world is within its span of stages
 * (`world.ts`), so a report the world has outrun is never sent. When a letter may be sent, it is the
 * one whose span closes soonest, so nothing current is starved by newer news, and on a tie the first in
 * this table. At most one is sent per pass, and then a gap of live play must run before the next.
 * No randomness is involved, and nothing here grants or removes a resource.
 *
 * None of it waits on a Sin, a reply, a phone call or whether anything was opened. A bulletin that
 * leans on an earlier letter checks that the letter was received (deleted mail was still received).
 */
import { CIVIL_DAY_MS, civilParts, type CivilMs } from './calendar.js';
import type { GameState, ReceivedEmail } from './state.js';
import { worldStage, type WorldStage } from './world.js';

/**
 * Live play before the next background letter may follow one that was sent. Story mail neither waits
 * for it nor resets it. Long enough that the letters of one stage are spread over its days (12 minutes
 * is about five hours of the world's time).
 */
export const WORLD_MAIL_GAP_SECONDS = 12 * 60;
/** The shorter gap after a newsletter (`emails.ts`), so the two never land on top of each other. */
export const WORLD_MAIL_NEWSLETTER_GAP_SECONDS = 6 * 60;

/** The most background letters that can have accumulated during one descent. */
export const ABSENCE_MAIL_LIMIT = 2;

export interface BulletinDef {
  /** Id, and the key of its copy in the strings catalog. */
  readonly id: string;
  /** Set when Gideon writes it: his later letter closes the replies to an earlier one. */
  readonly person?: 'gideon';
  /** First and last stage at which this is still news, inclusive. */
  readonly stages: readonly [WorldStage, WorldStage];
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

const received = (state: GameState, id: string): boolean =>
  state.lifetime.inbox.some((e) => e.id === id);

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

const always =
  (key: string) =>
  (_state: GameState): string =>
    key;

/** The catalog. Its order is the tie rule: keep a story's instalments in the order they happen. */
export const BULLETIN_DEFS: readonly BulletinDef[] = [
  {
    id: 'almanac-fair',
    stages: [0, 3],
    publisher: 'almanac',
    // The glad copy belongs to a county untouched. Once the region feels it the paper's cheer has
    // begun to crack, so an unsent fair waits there for the one that is not held.
    requires: (s) =>
      received(s, 'newsletter-local') &&
      (worldStage(s) >= 2 || (worldStage(s) === 0 && lastFairYear(s.calendar.at) >= 2015)),
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
    vars: (s) => ({ fairYear: lastFairYear(s.calendar.at) }),
  },
  {
    id: 'gideon-insurer',
    person: 'gideon',
    stages: [1, 2],
    home: true,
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
    state: withMail(state, bulletinEntry(state, def, now), WORLD_MAIL_GAP_SECONDS),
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
      next = withMail(next, bulletinEntry(then, def, now), WORLD_MAIL_GAP_SECONDS);
    }
  }
  return next;
}
