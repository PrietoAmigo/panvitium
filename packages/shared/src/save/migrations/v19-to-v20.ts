/**
 * Save migration v19 → v20 (ADR-023, ADR-048): the inbox rewritten and re-timed a third time.
 *
 *   1. The emails that were rewritten keep the words they were delivered with: their entries are marked
 *      with the archived variant that holds the old text (`strings.mail.archive.ts`). An entry already
 *      pinned to older words stays where it is.
 *   2. Fausto's fourth letter is now his third, `fausto-3-friend`, curse and all: an entry takes the new
 *      id, so the letter is not sent again and deleting it still lifts the curse. His old third is
 *      retired and leaves the inbox; its arm timer stays, as the record that its plate was seen.
 *   3. The timers of letters still on their way are dropped, since they were armed by other triggers:
 *      a letter still due arms afresh.
 *   4. Bishop Crane's letter now turns Father Tom as it arrives, and the rest of the Church follows from
 *      that. A save that holds the letter is given the flag, or it would wait for them for ever.
 *   5. The debuff Fraying is renamed Smitten, `flagFraying` → `flagSmitten`.
 *   6. The background letters' scheduler is retired, and its gap `world.mailGap` with it.
 *
 * The lists are frozen here on purpose: a migration must go on meaning what it meant when it shipped.
 * Defensive about shape (the blob is untyped on load).
 */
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
  'almanac-fairground',
  'almanac-bridge',
  'almanac-last',
  'fr-tom-2',
  'fr-stahl-1',
  'fr-stahl-2',
  'parish-3',
  'fausto-1',
  'fausto-2',
  'fausto-4',
  'fausto-5',
  'reuben-1',
  'reuben-2',
  'reuben-3',
  'reuben-4',
]);

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : undefined;
}

function carried(entry: unknown): unknown {
  const e = asRecord(entry);
  if (e === undefined || typeof e.id !== 'string' || !REWRITTEN.has(e.id)) return entry;
  const id = e.id === 'fausto-4' ? 'fausto-3-friend' : e.id;
  const variant = typeof e.variant === 'string' ? e.variant : undefined;
  // The knock had never been rewritten, so its v15 mail read as it still did at v19.
  if (variant === undefined || (variant === 'v15' && id === 'fausto-5'))
    return { ...e, id, variant: 'v19' };
  return { ...e, id, variant: /^v\d/.test(variant) ? variant : `v19-${variant}` };
}

export const migrateV19ToV20: SaveMigration = {
  from: 19,
  to: 20,
  migrate(blob) {
    const next: Record<string, unknown> = { ...blob, schemaVersion: 20 };
    const before = asRecord(next.state);
    if (!before) return next;

    const { flagFraying, ...state } = before;
    if (flagFraying === true) state.flagSmitten = true;

    // Empty records are left off the wire, as a save writes them.
    const world = asRecord(state.world);
    if (world !== undefined) {
      const { mailGap: _gap, ...rest } = world;
      if (Object.keys(rest).length > 0) state.world = rest;
      else delete state.world;
    }

    const lifetime = asRecord(state.lifetime);
    if (lifetime !== undefined) {
      const inbox = Array.isArray(lifetime.inbox) ? lifetime.inbox : undefined;
      const had = new Set((inbox ?? []).map((e) => asRecord(e)?.id));
      const { emailArmedAt, ...others } = lifetime;
      const armed = asRecord(emailArmedAt);
      const kept = Object.entries(armed ?? {}).filter(([id]) => id === 'fausto-3' || had.has(id));
      if (had.has('bishop-crane')) state.flagFatherMad = true;
      state.lifetime = {
        ...others,
        ...(kept.length > 0 ? { emailArmedAt: Object.fromEntries(kept) } : {}),
        ...(inbox !== undefined
          ? { inbox: inbox.filter((e) => asRecord(e)?.id !== 'fausto-3').map(carried) }
          : {}),
      };
    }
    next.state = state;
    return next;
  },
};
