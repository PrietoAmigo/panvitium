/**
 * Save migration v15 → v16 (ADR-023, ADR-044, ADR-045): the fictional calendar. The world now has a
 * date of its own, mail carries the date it was sent, and the background letters keep a record of the
 * world's reaction. An older save recorded none of that, so everything here is an APPROXIMATION made
 * from what it does hold, and never claims to be more:
 *
 *   1. `state.calendar` is set to the opening date plus the months of the completed descents
 *      (`calendarForDescents`). Surface time was never recorded in fictional days, so none is
 *      claimed: the date is the earliest the save can have reached.
 *   2. Every inbox entry gets a `sentAt`, spread between the known moments in proportion to the real
 *      stamps: the game's start (the opening date), Gideon's first and second letters (two minutes
 *      after the first and second return) and the save itself (the current date). The dates never run
 *      backwards in delivery order, whatever the real stamps say, and are marked `sentApprox`, which
 *      the inbox shows to the month only.
 *   3. Every inbox entry gets `variant: 'v15'`, so mail already delivered keeps the words it was
 *      delivered with although the catalog has been rewritten.
 *   4. A night on the ward whose report is still on its way is dated today: the report follows it by
 *      two minutes of play, so it has only just happened. If the report had already arrived, no date
 *      is needed and none is invented.
 *   5. `state.world` starts with no stage dated (the first tick dates the ones already reached) and a
 *      full mail gap, so nothing new lands on load and the bulletins of stages long past never do.
 *
 * Resources, flags, order, read / answered / deleted marks, arm timers, calls and every real
 * timestamp are untouched. Defensive about shape (the blob is untyped on load).
 */
import { CALENDAR_EPOCH, calendarForDescents, type CivilMs } from '@panvitium/sim';
import type { SaveMigration } from '../migrate.js';

/** The gap the background letters kept at v16 (their scheduler is retired since, ADR-048). */
const MAIL_GAP_SECONDS = 6 * 60;

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : undefined;
}

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** Gideon's first two letters each follow their return by this much real time. */
const GIDEON_DELAY_MS = 2 * 60 * 1000;

/** A moment known on both clocks. */
interface Anchor {
  readonly real: number;
  readonly civil: CivilMs;
}

/** The civil date of a real stamp, interpolated between the anchors and held at their ends. */
function civilAt(real: number, anchors: readonly Anchor[]): CivilMs {
  let prev = anchors[0] as Anchor;
  if (real <= prev.real) return prev.civil;
  for (const next of anchors.slice(1)) {
    if (real <= next.real) {
      const share = (real - prev.real) / (next.real - prev.real);
      return Math.floor(prev.civil + share * (next.civil - prev.civil));
    }
    prev = next;
  }
  return prev.civil;
}

export const migrateV15ToV16: SaveMigration = {
  from: 15,
  to: 16,
  migrate(blob) {
    const next: Record<string, unknown> = { ...blob, schemaVersion: 16 };
    const state = asRecord(next.state);
    if (!state) return next;

    const descents = Math.max(0, Math.floor(num(state.katabasisCount) ?? 0));
    const today = calendarForDescents(descents);
    const lifetime = asRecord(state.lifetime);
    const rawInbox = lifetime?.inbox;
    const inbox = Array.isArray(rawInbox) ? rawInbox.map((e) => asRecord(e) ?? {}) : undefined;

    let nextLifetime = lifetime;
    if (lifetime && inbox) {
      const stamps = inbox.map((e) => num(e.receivedAt)).filter((n) => n !== undefined);
      const end = num(state.lastTickAt) ?? Math.max(0, ...stamps);
      const start = num(state.startedAt) ?? Math.min(end, ...stamps);
      const returnOf = (id: string, n: number): Anchor[] => {
        const at = num(inbox.find((e) => e.id === id)?.receivedAt);
        return at === undefined || descents < n
          ? []
          : [{ real: at - GIDEON_DELAY_MS, civil: calendarForDescents(n) }];
      };
      // Keep only the anchors that move forward on the real clock (a wound-back host clock may not).
      const anchors: Anchor[] = [{ real: start, civil: CALENDAR_EPOCH }];
      for (const a of [
        ...returnOf('gideon-1', 1),
        ...returnOf('gideon-2', 2),
        { real: end, civil: today },
      ]) {
        if (a.real > (anchors[anchors.length - 1] as Anchor).real) anchors.push(a);
      }
      let latest: CivilMs = CALENDAR_EPOCH;
      nextLifetime = {
        ...lifetime,
        inbox: inbox.map((e) => {
          latest = Math.max(latest, civilAt(num(e.receivedAt) ?? start, anchors));
          return { ...e, sentAt: latest, sentApprox: true, variant: 'v15' };
        }),
      };
    }

    const wardReportPending =
      state.flagMarenDead === true && !(inbox ?? []).some((e) => e.id === 'newsletter-ward');

    next.state = {
      ...state,
      ...(nextLifetime !== undefined ? { lifetime: nextLifetime } : {}),
      calendar: { at: today, carry: 0 },
      world: { mailGap: MAIL_GAP_SECONDS },
      ...(wardReportPending ? { wardAt: today } : {}),
    };
    return next;
  },
};
