/**
 * Save migration v17 → v18 (ADR-023, ADR-047): the inbox rewritten a second time.
 *
 *   1. The emails that were rewritten keep the words they were delivered with: their entries are marked
 *      with the archived variant that holds the old text (`strings.mail.archive.ts`). An entry already
 *      pinned to older words stays where it is.
 *   2. The crisis copy of `almanac-fair` is now a letter of its own, `almanac-fairground`: an entry
 *      delivered in that copy takes the new id, so it is not sent again.
 *   3. `playSeconds` (new) is seeded from the calendar, which has counted a day per hour of surface play
 *      since v16. Older play was never recorded there, so for an old save it is a floor.
 *
 * Father Stahl's second letter now lays the debuff Fraying as it arrives. A save that already holds the
 * letter is not given it: the old letter did no such thing, and its call may be long past answering.
 *
 * The lists are frozen here on purpose: a migration must go on meaning what it meant when it shipped.
 * Defensive about shape (the blob is untyped on load).
 */
import { calendarForDescents, CIVIL_DAY_MS, SURFACE_SECONDS_PER_DAY } from '@panvitium/sim';
import type { SaveMigration } from '../migrate.js';

const REWRITTEN: ReadonlySet<string> = new Set([
  'gideon-1',
  'gideon-2',
  'gideon-3',
  'gideon-4',
  'gideon-insurer',
  'gideon-renewal',
  'newsletter-local',
  'newsletter-ward',
  'almanac-fair',
  'fr-tom-2',
  'parish-1',
  'parish-2',
  'parish-3',
  'bishop-crane',
  'fr-stahl-1',
  'fr-stahl-2',
  'fausto-1',
  'fausto-2',
  'fausto-3',
  'fausto-4',
  'reuben-3',
]);

/** Those whose v15 words the archive holds; the rest of the v15 mail read the same up to v17. */
const PINNED_AT_V15: ReadonlySet<string> = new Set([
  'newsletter-local',
  'newsletter-ward',
  'fr-tom-2',
  'fr-stahl-2',
]);

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : undefined;
}

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

function carried(entry: unknown): unknown {
  const e = asRecord(entry);
  if (e === undefined || typeof e.id !== 'string') return entry;
  const variant = typeof e.variant === 'string' ? e.variant : undefined;
  const id =
    e.id === 'almanac-fair' && /^(v16-)?crisis$/.test(variant ?? '') ? 'almanac-fairground' : e.id;
  // Father Tom's first letter lost only the copy that spoke of a gift already made.
  const rewritten = REWRITTEN.has(e.id) || (e.id === 'fr-tom-1' && variant === 'after-gift');
  if (!rewritten || variant?.startsWith('v16') === true) return { ...e, id };
  if (variant === 'v15') return PINNED_AT_V15.has(e.id) ? entry : { ...e, variant: 'v17' };
  return { ...e, id, variant: variant === undefined ? 'v17' : `v17-${variant}` };
}

export const migrateV17ToV18: SaveMigration = {
  from: 17,
  to: 18,
  migrate(blob) {
    const next: Record<string, unknown> = { ...blob, schemaVersion: 18 };
    const state = asRecord(next.state);
    if (!state) return next;

    const lifetime = asRecord(state.lifetime);
    const at = num(asRecord(state.calendar)?.at);
    const days =
      at === undefined
        ? 0
        : (at - calendarForDescents(num(state.katabasisCount) ?? 0)) / CIVIL_DAY_MS;
    next.state = {
      ...state,
      ...(days > 0 ? { playSeconds: days * SURFACE_SECONDS_PER_DAY } : {}),
      ...(lifetime !== undefined && Array.isArray(lifetime.inbox)
        ? { lifetime: { ...lifetime, inbox: lifetime.inbox.map(carried) } }
        : {}),
    };
    return next;
  },
};
