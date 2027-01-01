/**
 * Save migration v18 → v19 (ADR-023): Imperium can no longer be delegated to acolytes. An acolyte a
 * save left on it would go on casting with no control on the scroll to recall it, so it returns to
 * idle (a delegated cycle is free, so nothing is owed). The player's own Imperium, in flight or
 * repeating, is untouched.
 *
 * The idle wire form omits the cycle timer. Defensive about shape (the blob is untyped on load).
 */
import type { SaveMigration } from '../migrate.js';

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : undefined;
}

export const migrateV18ToV19: SaveMigration = {
  from: 18,
  to: 19,
  migrate(blob) {
    const next: Record<string, unknown> = { ...blob, schemaVersion: 19 };
    const state = asRecord(next.state);
    const lifetime = asRecord(state?.lifetime);
    if (!lifetime || !Array.isArray(lifetime.acolytes)) return next;

    const acolytes = lifetime.acolytes.map((a: unknown) => {
      const acolyte = asRecord(a);
      if (acolyte?.assignedAction !== 'imperium') return a;
      const { remainingSeconds: _timer, ...rest } = acolyte;
      return { ...rest, assignedAction: null };
    });
    next.state = { ...state, lifetime: { ...lifetime, acolytes } };
    return next;
  },
};
