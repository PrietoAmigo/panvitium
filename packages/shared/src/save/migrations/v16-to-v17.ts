/**
 * Save migration v16 → v17 (ADR-023, ADR-046): the inbox cut down to its story. Three things happen to
 * mail, and nothing else in the save moves:
 *
 *   1. The retired emails (below) leave the inbox, read or not, and their arm timers go with them.
 *      None of them ever granted, cost or unlocked anything.
 *   2. The emails that were rewritten keep the words they were delivered with: their entries are marked
 *      with the archived variant that holds the old text (`strings.mail.archive.ts`). An entry already
 *      pinned to its v15 words stays there when the archive has them; the rest of the v15 mail read
 *      the same up to v16.
 *   3. Every other entry is untouched, dates, marks and order included.
 *
 * Both lists are frozen here on purpose: a migration must go on meaning what it meant when it shipped.
 * Defensive about shape (the blob is untyped on load).
 */
import type { SaveMigration } from '../migrate.js';

const RETIRED: ReadonlySet<string> = new Set([
  // Once-only newsletters.
  'newsletter-markets',
  'newsletter-class-action',
  'newsletter-health',
  'newsletter-broker',
  'newsletter-outrage',
  'newsletter-charity',
  'newsletter-wealth',
  'newsletter-crime',
  'newsletter-attention',
  'newsletter-discipline',
  'newsletter-seismic',
  'newsletter-luxuria',
  'newsletter-avaritia',
  'newsletter-tristitia',
  // Background letters.
  'gideon-office',
  'gideon-daniel',
  'regional-staffing',
  'national-returns',
  'national-inquiry',
  'national-intervention',
  'national-correction',
  'parish-pantry',
  'intl-registry',
  'intl-shipping',
  'intl-hospital',
  'seismic-followup',
  'world-settlement',
  'world-rationing',
  'civil-registry',
  'civil-post',
]);

const REWRITTEN: ReadonlySet<string> = new Set([
  'fr-stahl-1',
  'fr-stahl-2',
  'fausto-3',
  'reuben-1',
  'reuben-2',
  'reuben-3',
  'reuben-4',
  'newsletter-local',
  'newsletter-ward',
  'almanac-fair',
  'almanac-bridge',
  'almanac-last',
]);

/** Rewritten once before, at v16, so the archive already holds their v15 words. */
const PINNED_AT_V15: ReadonlySet<string> = new Set([
  'fr-stahl-2',
  'newsletter-local',
  'newsletter-ward',
]);

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : undefined;
}

/** The entry as it must be kept, marked with its old wording when its text has since changed. */
function pinned(entry: unknown): unknown {
  const e = asRecord(entry);
  if (e === undefined || typeof e.id !== 'string' || !REWRITTEN.has(e.id)) return entry;
  if (e.variant === 'v15') return PINNED_AT_V15.has(e.id) ? entry : { ...e, variant: 'v16' };
  return { ...e, variant: typeof e.variant === 'string' ? `v16-${e.variant}` : 'v16' };
}

export const migrateV16ToV17: SaveMigration = {
  from: 16,
  to: 17,
  migrate(blob) {
    const next: Record<string, unknown> = { ...blob, schemaVersion: 17 };
    const state = asRecord(next.state);
    const lifetime = asRecord(state?.lifetime);
    if (!state || !lifetime) return next;

    const armed = asRecord(lifetime.emailArmedAt);
    next.state = {
      ...state,
      lifetime: {
        ...lifetime,
        ...(Array.isArray(lifetime.inbox)
          ? {
              inbox: lifetime.inbox
                .filter((e) => !RETIRED.has(String(asRecord(e)?.id)))
                .map(pinned),
            }
          : {}),
        ...(armed !== undefined
          ? {
              emailArmedAt: Object.fromEntries(
                Object.entries(armed).filter(([id]) => !RETIRED.has(id)),
              ),
            }
          : {}),
      },
    };
    return next;
  },
};
