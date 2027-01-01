import { describe, it, expect } from 'vitest';
import {
  createInitialState,
  CURSED_EMAIL_IDS,
  deleteEmail,
  EMAIL_DEFS,
  smittenActive,
  tick,
} from '@panvitium/sim';
import {
  deserializeGameState,
  serializeGameState,
  type SerializedGameState,
} from './state-schema.js';
import { CURRENT_SCHEMA_VERSION, newDeviceId, type SaveBlob } from './schema.js';
import { mailArchive } from '../strings.mail.archive.js';
import { migrateSave, SaveMigrationError, type SaveMigration } from './migrate.js';
import { migrateV3ToV4 } from './migrations/v3-to-v4.js';
import { migrateV13ToV14 } from './migrations/v13-to-v14.js';
import { migrateV14ToV15 } from './migrations/v14-to-v15.js';
import { migrateV15ToV16 } from './migrations/v15-to-v16.js';
import { migrateV16ToV17 } from './migrations/v16-to-v17.js';
import { migrateV17ToV18 } from './migrations/v17-to-v18.js';
import { migrateV18ToV19 } from './migrations/v18-to-v19.js';
import { migrateV19ToV20 } from './migrations/v19-to-v20.js';

function currentBlob(): SaveBlob {
  const state = createInitialState('seed', 1000);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    saveVersion: 0,
    lastTickAt: state.lastTickAt,
    deviceId: newDeviceId(),
    state: serializeGameState(state),
  };
}

describe('migrateSave', () => {
  it('passes a current-version blob straight through', () => {
    const blob = currentBlob();
    expect(migrateSave(blob)).toEqual(blob);
  });

  it('throws on a blob with no numeric version', () => {
    expect(() => migrateSave({ foo: 'bar' })).toThrow(SaveMigrationError);
  });

  it('throws on a version newer than supported', () => {
    const future = { ...currentBlob(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 };
    expect(() => migrateSave(future)).toThrow(/newer than supported/);
  });

  it('throws when a version gap has no registered migration', () => {
    const older = { ...currentBlob(), schemaVersion: CURRENT_SCHEMA_VERSION - 1 };
    expect(() => migrateSave(older, [])).toThrow(/No migration registered/);
  });

  it('applies a registered migration to upgrade an older blob', () => {
    // Simulate a v0 -> v1 upgrade: the only difference is the version stamp.
    const upgrade: SaveMigration = {
      from: CURRENT_SCHEMA_VERSION - 1,
      to: CURRENT_SCHEMA_VERSION,
      migrate: (blob) => ({ ...blob, schemaVersion: CURRENT_SCHEMA_VERSION }),
    };
    const older = { ...currentBlob(), schemaVersion: CURRENT_SCHEMA_VERSION - 1 };
    const result = migrateSave(older, [upgrade]);
    expect(result.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });
});

describe('v1 → v2 migration (reprobate-subtype / conversion removal)', () => {
  /** A v1-shaped raw blob: per-subtype reprobates record, conversionPool, defixio.target. */
  function v1Blob(): Record<string, unknown> {
    const base = currentBlob();
    const lifetime = base.state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 1,
      state: {
        ...base.state,
        lifetime: {
          ...lifetime,
          reprobates: {
            reprobate: 100,
            glutton: 40,
            degenerate: 10,
            gambler: 5,
            nihilist: 5,
            choleric: 20,
            husk: 0,
            celebrity: 15,
            sigma: 5,
          },
          conversionPool: 0.7,
          defixio: { target: 'choleric', elapsed: 42 },
        },
      },
    };
  }

  it('sums the per-subtype counts, drops conversionPool, retires the old defixio curse', () => {
    const migrated = migrateSave(v1Blob()); // chains v1 → v2 → … → v8
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime.reprobates).toBe(200); // 100+40+10+5+5+20+0+15+5
    expect('conversionPool' in migrated.state.lifetime).toBe(false);
    // v1→v2 stripped the subtype target off the old cull curse; v7→v8 then retired the curse
    // entirely (Defixio is now a single-use suicide buff), so no defixio survives the full chain.
    expect('defixio' in migrated.state.lifetime).toBe(false);
  });

  it('handles a v1 save with no defixio and an empty reprobate record', () => {
    const blob = v1Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    lifetime.reprobates = {
      reprobate: 0,
      glutton: 0,
      degenerate: 0,
      gambler: 0,
      nihilist: 0,
      choleric: 0,
      husk: 0,
      celebrity: 0,
      sigma: 0,
    };
    delete lifetime.defixio;
    delete lifetime.conversionPool;
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.reprobates).toBe(0);
    expect('defixio' in migrated.state.lifetime).toBe(false);
  });
});

describe('v2 → v3 migration (legacy business system → Mercatus)', () => {
  /** A v2-shaped raw blob: owned businesses + an in-flight build queue, gold as a wire string. */
  function v2Blob(): Record<string, unknown> {
    const base = currentBlob();
    const lifetime = base.state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 2,
      state: {
        ...base.state,
        lifetime: {
          ...lifetime,
          gold: '100',
          businesses: { 'gula-mercatura-1': 2, 'avaritia-mercatura-2': 1 },
          buildQueue: [{ businessId: 'ira-mercatura-1', remainingSeconds: 30 }],
        },
      },
    };
  }

  it('credits 25% of each owned build cost, fizzles the queue, drops both fields', () => {
    const migrated = migrateSave(v2Blob());
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    // floor(500 × 0.25) × 2 + floor(25000 × 0.25) × 1 = 250 + 6250 = 6500, on top of 100 held.
    expect(migrated.state.lifetime.gold).toBe('6600');
    expect('businesses' in migrated.state.lifetime).toBe(false);
    expect('buildQueue' in migrated.state.lifetime).toBe(false);
    // The new system starts from scratch: depths are seeded by omission.
    expect('mercatusDepths' in migrated.state.lifetime).toBe(false);
  });

  it('is a no-op gold-wise for a v2 save with no businesses, and tolerates junk entries', () => {
    const blob = v2Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    lifetime.businesses = { acme: 3, 'gula-mercatura-1': 'lots', 'ira-mercatura-2': -4 };
    delete lifetime.buildQueue;
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.gold).toBe('100'); // unknown id / NaN / negative all credit 0
    expect('businesses' in migrated.state.lifetime).toBe(false);
  });
});

describe('v3 → v4 migration (Decimatio rite caedis → caedes rename)', () => {
  /** A v3-shaped raw blob carrying the old `caedis` id in every persisted action reference. */
  function v3Blob(): Record<string, unknown> {
    const base = currentBlob();
    const lifetime = base.state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 3,
      state: {
        ...base.state,
        lifetime: {
          ...lifetime,
          autoRepeat: ['caedis', 'pogrom'],
          actionQueue: [
            { actionId: 'caedis', remainingSeconds: 4 },
            { actionId: 'indagatio', remainingSeconds: 12 },
          ],
          acolytes: [
            { id: 1, assignedAction: 'caedis' },
            { id: 2, assignedAction: null },
            { id: 3, assignedAction: 'pogrom' },
          ],
        },
      },
    };
  }

  it('rewrites caedis → caedes in autoRepeat, the action queue, and acolyte delegations', () => {
    // The v3 → v4 step alone (the full chain then retires the rites at v10 → v11, below).
    const stepped = migrateV3ToV4.migrate(v3Blob());
    expect(stepped.schemaVersion).toBe(4);
    const lifetime = (stepped.state as { lifetime: Record<string, unknown> }).lifetime;
    expect(lifetime.autoRepeat).toEqual(['caedes', 'pogrom']);
    expect((lifetime.actionQueue as { actionId: string }[]).map((t) => t.actionId)).toEqual([
      'caedes',
      'indagatio',
    ]);
    expect(
      (lifetime.acolytes as { assignedAction: string | null }[]).map((a) => a.assignedAction),
    ).toEqual(['caedes', null, 'pogrom']);
  });

  it('carried through the whole chain, the retired rites end up stripped (v10 → v11)', () => {
    const migrated = migrateSave(v3Blob());
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime.autoRepeat).toEqual([]);
    expect(migrated.state.lifetime.actionQueue.map((t) => t.actionId)).toEqual(['indagatio']);
    expect(migrated.state.lifetime.acolytes.map((a) => a.assignedAction)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('is a no-op for a v3 save that never worked the rite', () => {
    const blob = v3Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    lifetime.autoRepeat = [];
    lifetime.actionQueue = [];
    lifetime.acolytes = [];
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.autoRepeat).toEqual([]);
    expect(migrated.state.lifetime.actionQueue).toEqual([]);
    expect(migrated.state.lifetime.acolytes).toEqual([]);
  });
});

describe('v4 → v5 migration (Mercatus → the Faeneratio loop)', () => {
  /** A v4-shaped raw blob: per-Sin Mercatus depths, gold as a wire string. */
  function v4Blob(): Record<string, unknown> {
    const base = currentBlob();
    const lifetime = base.state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 4,
      state: {
        ...base.state,
        lifetime: {
          ...lifetime,
          gold: '100',
          mercatusDepths: { gula: 4, avaritia: 3, superbia: 2 },
        },
      },
    };
  }

  it('credits each trade’s divest value on the frozen curve and drops the field', () => {
    const migrated = migrateSave(v4Blob());
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    // Per the frozen table (C0 50, r 1.6; Avaritiae ratio 1.6 × 0.995; Superbiae ×1.25):
    //   gula d4:     floor(0.25 × 50·(1.6⁴−1)/0.6)               = floor(115.70)  = 115
    //   avaritia d3: floor(0.25 × 50·(1.592³−1)/0.592)           = floor(64.08)   = 64
    //   superbia d2: floor(0.25 × 50·(1.6²−1)/0.6 × 1.25)        = floor(40.625)  = 40
    // 115 + 64 + 40 = 219, on top of the 100 held.
    expect(migrated.state.lifetime.gold).toBe('319');
    expect('mercatusDepths' in migrated.state.lifetime).toBe(false);
    // The new system seeds by omission: no hoard, no contracts on the migrated wire.
    expect('hoard' in migrated.state.lifetime).toBe(false);
    expect('syngraphae' in migrated.state.lifetime).toBe(false);
  });

  it('is a no-op gold-wise with no depths, and tolerates junk entries (credit 0)', () => {
    const blob = v4Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    lifetime.mercatusDepths = { acme: 9, gula: 'lots', ira: -4, luxuria: 0 };
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.gold).toBe('100'); // unknown sin / NaN / non-positive credit 0
    expect('mercatusDepths' in migrated.state.lifetime).toBe(false);
  });

  it('leaves a v4 save without the field untouched apart from the version stamp', () => {
    const blob = v4Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    delete lifetime.mercatusDepths;
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.gold).toBe('100');
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });
});

describe('v5 → v6 migration (invocation roster rework)', () => {
  /** A v5-shaped raw blob with active invocations + the old world-still pending flag + lockout. */
  function v5Blob(): Record<string, unknown> {
    const base = currentBlob();
    const lifetime = base.state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 5,
      state: {
        ...base.state,
        lifetime: {
          ...lifetime,
          invocations: { midas: 1, imp: 2 },
          invocationRunners: { imp: 1.5 },
          invocationDurations: { aurevora: 3 },
          pendingMorpheus: true,
          morpheusLockedOut: true,
        },
      },
    };
  }

  it('clears active invocations + timers and maps the world-still pending flag to Astiwihad', () => {
    const migrated = migrateSave(v5Blob());
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime.invocations).toEqual({});
    expect('invocationRunners' in migrated.state.lifetime).toBe(false);
    expect('invocationDurations' in migrated.state.lifetime).toBe(false);
    expect('pendingMorpheus' in migrated.state.lifetime).toBe(false);
    expect('morpheusLockedOut' in migrated.state.lifetime).toBe(false);
    expect(migrated.state.lifetime.pendingAstiwihad).toBe(true);
    expect(migrated.state.lifetime.apexInvoked).toBe('astiwihad');
  });

  it('seeds apexInvoked from a pending Erinyes when no Morpheus flag was set', () => {
    const blob = v5Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    delete lifetime.pendingMorpheus;
    delete lifetime.morpheusLockedOut;
    lifetime.pendingErinyes = true;
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.apexInvoked).toBe('erinyes');
    expect(migrated.state.lifetime.pendingErinyes).toBe(true);
    expect(migrated.state.lifetime.pendingAstiwihad ?? false).toBe(false);
  });
});

describe('v6 → v7 migration (Stagnation resource renamed to Desidia)', () => {
  /** A v6-shaped raw blob carrying the old top-level `stagnation` field. */
  function v6Blob(): Record<string, unknown> {
    const base = currentBlob();
    return {
      ...base,
      schemaVersion: 6,
      state: { ...(base.state as Record<string, unknown>), stagnation: 42.5, desidiaActive: true },
    };
  }

  it('renames state.stagnation to state.desidia, preserving the value and the toggle flag', () => {
    const migrated = migrateSave(v6Blob());
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.desidia).toBe(42.5);
    expect('stagnation' in migrated.state).toBe(false);
    expect(migrated.state.desidiaActive).toBe(true);
  });

  it('is a no-op for a v6 save that never banked any torpor (neither field on the wire)', () => {
    const blob = v6Blob();
    const state = blob.state as Record<string, unknown>;
    delete state.stagnation;
    delete state.desidiaActive;
    const migrated = migrateSave(blob);
    expect(migrated.state.desidia).toBeUndefined(); // absent on the wire; defaults to 0 at load
    expect('stagnation' in migrated.state).toBe(false);
  });
});

describe('v7 → v8 migration (maleficia rework)', () => {
  /** A v7-shaped raw blob: a live Hand of Glory timer, an old Defixio curse, and owned Iron Nails. */
  function v7Blob(): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 7,
      state: {
        ...state,
        lifetime: {
          ...lifetime,
          handOfGloryRemaining: 900,
          defixio: { elapsed: 5 },
          maleficia: ['iron_nails', 'black_robe', 'iron_nails'],
          emptioList: ['iron_nails', 'ars_serpens'],
          maleficiaPrices: { iron_nails: 300, ars_serpens: 2000 },
        },
      },
    };
  }

  it('carries the Hand of Glory timer into maleficiaBuffs, retires Defixio, strips Iron Nails', () => {
    const migrated = migrateSave(v7Blob());
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime.maleficiaBuffs).toEqual({ hand_of_glory: 900 });
    expect('handOfGloryRemaining' in migrated.state.lifetime).toBe(false);
    expect('defixio' in migrated.state.lifetime).toBe(false);
    expect(migrated.state.lifetime.maleficia).toEqual(['red_robe']);
    expect(migrated.state.lifetime.emptioList).toEqual(['ars_serpens']);
    expect(migrated.state.lifetime.maleficiaPrices).toEqual({ ars_serpens: 2000 });
  });

  it('is a no-op for a v7 save with no Hand of Glory buff, no curse, and no Iron Nails', () => {
    const blob = v7Blob();
    const lifetime = (blob.state as Record<string, unknown>).lifetime as Record<string, unknown>;
    delete lifetime.handOfGloryRemaining;
    delete lifetime.defixio;
    lifetime.maleficia = ['black_robe'];
    lifetime.emptioList = ['ars_serpens'];
    lifetime.maleficiaPrices = { ars_serpens: 2000 };
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime.maleficiaBuffs).toBeUndefined(); // absent on the wire → {} at load
    expect(migrated.state.lifetime.maleficia).toEqual(['red_robe']);
  });
});

describe('v8 → v9 migration (the retired invocation-runner channel)', () => {
  /** A v8-shaped raw blob still carrying a stale runner-timer map. */
  function v8Blob(runners?: Record<string, number>): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 8,
      state: {
        ...state,
        lifetime: runners ? { ...lifetime, invocationRunners: runners } : lifetime,
      },
    };
  }

  it('drops a lingering invocationRunners map and stamps the current version', () => {
    const migrated = migrateSave(v8Blob({ familiar: 3120.5, 'imp#1': 2 }));
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect('invocationRunners' in migrated.state.lifetime).toBe(false);
  });

  it('is a no-op for a v8 save without runner timers', () => {
    const blob = v8Blob();
    const migrated = migrateSave(blob);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    const lifetime = (blob.state as Record<string, unknown>).lifetime;
    expect(migrated.state.lifetime).toEqual(lifetime);
  });
});

describe('v9 → v10 migration (the Depraedatio relationship-tier rework)', () => {
  /** A v9-shaped raw blob with the given lifetime overrides. */
  function v9Blob(extra: Record<string, unknown>): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return { ...base, schemaVersion: 9, state: { ...state, lifetime: { ...lifetime, ...extra } } };
  }

  it('strips the retired contract ids and refunds their burned signing fees to gold', () => {
    const migrated = migrateSave(
      v9Blob({ gold: '1000', syngraphae: ['usura-1', 'usura-2', 'custodia-1', 'faeneratio-4'] }),
    );
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect('syngraphae' in migrated.state.lifetime).toBe(false);
    // 1000 + 500 + 5,000 + 500 + 500,000
    expect(migrated.state.lifetime.gold).toBe('507000');
  });

  it('drops the Peculium base stamped mid-descent', () => {
    const migrated = migrateSave(v9Blob({ hoardAtDescent: '7.25e12' }));
    expect('hoardAtDescent' in migrated.state.lifetime).toBe(false);
  });

  it('keeps the reserve and is a no-op for a v9 save without contracts', () => {
    const blob = v9Blob({ hoard: '12345' });
    const migrated = migrateSave(blob);
    expect(migrated.state.lifetime).toEqual((blob.state as Record<string, unknown>).lifetime);
  });
});

describe('v10 → v11 migration (the Decimatio category retired, ADR-038)', () => {
  /** A v10-shaped raw blob with the given lifetime overrides. */
  function v10Blob(extra: Record<string, unknown>): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return { ...base, schemaVersion: 10, state: { ...state, lifetime: { ...lifetime, ...extra } } };
  }

  it('drops the retired rites from the auto-repeat list, keeping any other id', () => {
    const migrated = migrateSave(v10Blob({ autoRepeat: ['pogrom', 'suggestion', 'caedes'] }));
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime.autoRepeat).toEqual(['suggestion']);
  });

  it('drops in-flight retired timers and credits back each one’s base gold price', () => {
    const migrated = migrateSave(
      v10Blob({
        gold: '1000',
        actionQueue: [
          { actionId: 'purgatio', remainingSeconds: 200 },
          { actionId: 'indagatio', remainingSeconds: 90 },
          { actionId: 'caedes', remainingSeconds: 0.5 },
          { actionId: 'pogrom', remainingSeconds: 30 },
        ],
      }),
    );
    expect(migrated.state.lifetime.actionQueue).toEqual([
      { actionId: 'indagatio', remainingSeconds: 90 },
    ]);
    // 1000 + 100,000 (Purgatio) + 10 (Caedes) + 100 (Pogrom)
    expect(migrated.state.lifetime.gold).toBe('101110');
  });

  it('returns an acolyte on a retired rite to idle and leaves the others working', () => {
    const migrated = migrateSave(
      v10Blob({
        acolytes: [
          { id: 1, assignedAction: 'caedes', remainingSeconds: 0.4 },
          { id: 2, assignedAction: 'suggestion', remainingSeconds: 0.7 },
          { id: 3, assignedAction: 'purgatio', remainingSeconds: 120 },
          { id: 4, assignedAction: null },
        ],
      }),
    );
    expect(migrated.state.lifetime.acolytes).toEqual([
      { id: 1, assignedAction: null },
      { id: 2, assignedAction: 'suggestion', remainingSeconds: 0.7 },
      { id: 3, assignedAction: null },
      { id: 4, assignedAction: null },
    ]);
  });

  it('is a no-op for a v10 save that never worked a Decimatio rite', () => {
    const blob = v10Blob({
      gold: '500',
      autoRepeat: ['suggestion'],
      actionQueue: [{ actionId: 'suggestion', remainingSeconds: 1 }],
      acolytes: [{ id: 1, assignedAction: 'indagatio', remainingSeconds: 40 }],
    });
    const migrated = migrateSave(blob);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime).toEqual((blob.state as Record<string, unknown>).lifetime);
  });
});

describe('v11 → v12 migration (the Black Robe renamed the Red Robe)', () => {
  /** A v11-shaped raw blob with the given lifetime overrides. */
  function v11Blob(extra: Record<string, unknown>): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return { ...base, schemaVersion: 11, state: { ...state, lifetime: { ...lifetime, ...extra } } };
  }

  it('rewrites black_robe to red_robe everywhere a save can carry it', () => {
    const migrated = migrateSave(
      v11Blob({
        maleficia: ['sulfur_censer', 'black_robe'],
        emptioList: ['black_robe', 'ars_serpens'],
        maleficiaPrices: { obsidian_mirror: 14210, black_robe: 640, ars_serpens: 2000 },
        actionQueue: [
          { actionId: 'emptio', remainingSeconds: 30, target: 'black_robe', paidGold: 640 },
          { actionId: 'indagatio', remainingSeconds: 90 },
        ],
        safeItem: 'black_robe',
      }),
    );
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    const lifetime = migrated.state.lifetime;
    expect(lifetime.maleficia).toEqual(['sulfur_censer', 'red_robe']);
    expect(lifetime.emptioList).toEqual(['red_robe', 'ars_serpens']);
    expect(lifetime.maleficiaPrices).toEqual({
      obsidian_mirror: 14210,
      red_robe: 640,
      ars_serpens: 2000,
    });
    expect(lifetime.actionQueue).toEqual([
      { actionId: 'emptio', remainingSeconds: 30, target: 'red_robe', paidGold: 640 },
      { actionId: 'indagatio', remainingSeconds: 90 },
    ]);
    expect(lifetime.safeItem).toBe('red_robe');
  });

  it('is a no-op for a v11 save that never held the robe', () => {
    const blob = v11Blob({
      maleficia: ['sulfur_censer'],
      emptioList: ['ars_serpens'],
      maleficiaPrices: { ars_serpens: 2000 },
      actionQueue: [{ actionId: 'emptio', remainingSeconds: 30, target: 'ars_serpens' }],
      safeItem: 'sulfur_censer',
    });
    const migrated = migrateSave(blob);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime).toEqual((blob.state as Record<string, unknown>).lifetime);
  });
});

describe('v12 → v13 migration (the Indagatio investment becomes a default percentage)', () => {
  /** A v12-shaped raw blob with the given lifetime overrides. */
  function v12Blob(extra: Record<string, unknown>): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return { ...base, schemaVersion: 12, state: { ...state, lifetime: { ...lifetime, ...extra } } };
  }

  it('drops the gold stake and refunds it into liquid gold', () => {
    const migrated = migrateSave(v12Blob({ gold: '1000', indagatioInvestment: '250' }));
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    const lifetime = migrated.state.lifetime;
    expect('indagatioInvestment' in lifetime).toBe(false);
    expect(lifetime.gold).toBe('1250');
    // The new percentage seeds by omission: the player chooses a share afresh.
    expect(lifetime.indagatioInvestPercent).toBeUndefined();
  });

  it('refunds a stake beyond the safe-integer range exactly (BigNum gold)', () => {
    const migrated = migrateSave(v12Blob({ gold: '1e30', indagatioInvestment: '1e30' }));
    expect(migrated.state.lifetime.gold).toBe('2e+30');
  });

  it('drops a malformed stake without crediting anything', () => {
    const migrated = migrateSave(v12Blob({ gold: '1000', indagatioInvestment: 42 }));
    expect('indagatioInvestment' in migrated.state.lifetime).toBe(false);
    expect(migrated.state.lifetime.gold).toBe('1000');
  });

  it('is a no-op for a v12 save that held no stake', () => {
    const blob = v12Blob({ gold: '1000' });
    const migrated = migrateSave(blob);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.lifetime).toEqual((blob.state as Record<string, unknown>).lifetime);
  });
});

describe('v13 → v14 migration (the first-descent cinematic)', () => {
  /** A v13-shaped raw blob with the given top-level state overrides. */
  function v13Blob(extra: Record<string, unknown>): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    return { ...base, schemaVersion: 13, state: { ...state, ...extra } };
  }

  it('marks the cinematic seen for a save that had already descended', () => {
    const migrated = migrateSave(v13Blob({ katabasisCount: 3 }));
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.state.firstDescentSeen).toBe(true);
    expect(migrated.state.katabasisCount).toBe(3);
  });

  it('leaves the flag absent for a save that has not yet descended', () => {
    const blob = v13Blob({});
    expect('katabasisCount' in (blob.state as Record<string, unknown>)).toBe(false);
    const migrated = migrateSave(blob);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect('firstDescentSeen' in migrated.state).toBe(false);
    // Everything that was there is untouched (later migrations only add).
    expect(migrated.state).toMatchObject(blob.state as Record<string, unknown>);
  });

  it('treats a zero or malformed count as no descent', () => {
    for (const katabasisCount of [0, -1, '2', null]) {
      const migrated = migrateV13ToV14.migrate(v13Blob({ katabasisCount }));
      expect(migrated.schemaVersion).toBe(14);
      expect('firstDescentSeen' in (migrated.state as Record<string, unknown>)).toBe(false);
    }
  });
});

describe('v14 → v15 migration (Panvitium retired, ADR-039)', () => {
  /** A v14-shaped raw blob: lifetime and top-level state overrides on a current save. */
  function v14Blob(
    lifetimeExtra: Record<string, unknown>,
    stateExtra: Record<string, unknown> = {},
  ): Record<string, unknown> {
    const base = currentBlob();
    const state = base.state as Record<string, unknown>;
    const lifetime = state.lifetime as Record<string, unknown>;
    return {
      ...base,
      schemaVersion: 14,
      state: { ...state, ...stateExtra, lifetime: { ...lifetime, ...lifetimeExtra } },
    };
  }

  it('drops a burning Panvitium and its duration counter', () => {
    const migrated = migrateSave(
      v14Blob({ activeToggles: ['panvitium'], toggleDurations: { panvitium: 42.5 } }),
    );
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect('activeToggles' in migrated.state.lifetime).toBe(false);
    expect('toggleDurations' in migrated.state.lifetime).toBe(false);
  });

  it('drops the empty toggle list every v14 save carried, and nothing else', () => {
    const blob = v14Blob({ activeToggles: [] });
    const migrated = migrateSave(blob);
    const { activeToggles: _drop, ...rest } = (blob.state as Record<string, unknown>)
      .lifetime as Record<string, unknown>;
    expect(migrated.state.lifetime).toEqual(rest);
  });

  it('strips the retired The Long Burn achievement and keeps the rest in order', () => {
    const migrated = migrateSave(
      v14Blob(
        { activeToggles: [] },
        { achievements: ['first_stain', 'the_long_burn', 'eight_at_the_table'] },
      ),
    );
    expect(migrated.state.achievements).toEqual(['first_stain', 'eight_at_the_table']);
  });

  it('is defensive about a blob with no state', () => {
    const migrated = migrateV14ToV15.migrate({ schemaVersion: 14 });
    expect(migrated).toEqual({ schemaVersion: 15 });
  });
});

describe('v15 → v16 migration (the fictional calendar, ADR-044)', () => {
  const MIN = 60_000;
  const T0 = 1_700_000_000_000;

  /** A lived-in v15 save: read, unread, answered, deleted and armed mail, a curse, calls and flags. */
  function v15Blob(stateExtra: Record<string, unknown> = {}): Record<string, unknown> {
    const { calendar: _calendar, ...state } = currentBlob().state as Record<string, unknown>;
    return {
      ...currentBlob(),
      schemaVersion: 15,
      state: {
        ...state,
        souls: '123456',
        totalSoulsObtained: '2000000',
        startedAt: T0,
        lastTickAt: T0 + 600 * MIN,
        katabasisCount: 4,
        flagFatherMad: true,
        callsAnswered: ['the-cycle-turns'],
        callsPlaced: ['the-rectory'],
        achievements: ['first_stain'],
        lifetime: {
          ...(state.lifetime as Record<string, unknown>),
          flagFaustoCurse: true,
          inbox: [
            { id: 'newsletter-local', receivedAt: T0 + 3 * MIN, readAt: T0 + 4 * MIN },
            { id: 'parish-1', receivedAt: T0 + 5 * MIN, readAt: null, deleted: true },
            { id: 'gideon-1', receivedAt: T0 + 62 * MIN, readAt: T0 + 70 * MIN, answeredReply: 0 },
            { id: 'gideon-2', receivedAt: T0 + 122 * MIN, readAt: null },
            { id: 'fausto-4', receivedAt: T0 + 500 * MIN, readAt: T0 + 501 * MIN },
          ],
          emailArmedAt: { 'reuben-1': T0 + 590 * MIN },
        },
        ...stateExtra,
      },
    };
  }

  it('dates the save by its descents and its mail in order, and says that it is a guess', () => {
    const { state } = migrateSave(v15Blob());
    expect(state.calendar).toEqual({ at: Date.UTC(2016, 4, 1, 9), carry: 0 });
    const inbox = state.lifetime.inbox ?? [];
    const dates = inbox.map((e) => e.sentAt);
    expect([...dates].sort((a, b) => a - b)).toEqual(dates);
    expect(dates[0]).toBeGreaterThanOrEqual(Date.UTC(2015, 0, 1, 9));
    expect(dates.at(-1)).toBeLessThanOrEqual(state.calendar.at);
    // Gideon's first two letters follow the first two returns.
    expect(new Date(dates[2] as number).toISOString().slice(0, 7)).toBe('2015-05');
    expect(new Date(dates[3] as number).toISOString().slice(0, 7)).toBe('2015-09');
    for (const e of inbox) expect(e).toMatchObject({ sentApprox: true });
    // v15 words where they are archived as such; the rest read the same up to v17.
    expect(inbox.map((e) => e.variant)).toEqual(['v15', 'v17', 'v17', 'v17', 'v17']);
  });

  it('changes nothing else: order, marks, timers, curse, calls, flags, resources, real clocks', () => {
    const before = v15Blob();
    const { state } = migrateSave(before);
    const { lifetime: was, ...top } = before.state as Record<string, unknown>;
    const { inbox, ...rest } = was as Record<string, unknown>;
    expect(state).toMatchObject(top);
    // A timer still running was armed by a trigger since retired (v19 → v20): it starts afresh.
    const { emailArmedAt: _timers, ...others } = rest;
    expect(state.lifetime).toMatchObject(others);
    expect(state.lifetime.emailArmedAt).toBeUndefined();
    expect(
      state.lifetime.inbox?.map(
        ({ sentAt: _s, sentApprox: _a, variant: _v, ...technical }) => technical,
      ),
      // Fausto's fourth letter is his third since v20.
    ).toEqual(
      (inbox as { id: string }[]).map((e) =>
        e.id === 'fausto-4' ? { ...e, id: 'fausto-3-friend' } : e,
      ),
    );
  });

  it('is stable: again from the same save, and through save and load', () => {
    const blob = v15Blob();
    const once = migrateSave(blob);
    expect(migrateSave(blob)).toEqual(once);
    expect(migrateSave(once)).toEqual(once);
    let state = deserializeGameState(once.state);
    for (let i = 0; i < 3; i += 1) {
      state = deserializeGameState(
        JSON.parse(JSON.stringify(serializeGameState(state))) as SerializedGameState,
      );
    }
    expect(serializeGameState(state)).toEqual(once.state);
  });

  it('sends what the save is owed today, in order, and never an old id again', () => {
    let state = deserializeGameState(migrateSave(v15Blob()).state);
    const had = state.lifetime.inbox.length;
    const resources = [state.souls, state.totalSoulsObtained].map(String);
    for (let i = 0; i < 6 * 60 * 6; i += 1) state = tick(state, 10).state;
    const ids = state.lifetime.inbox.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.slice(had).filter((id) => /^almanac-/.test(id))).toEqual([
      'almanac-fair',
      'almanac-fairground',
      'almanac-bridge',
      'almanac-last',
    ]);
    for (const e of state.lifetime.inbox.slice(had)) {
      expect(e.sentAt).toBeGreaterThanOrEqual(Date.UTC(2016, 4, 1, 9));
      expect(e.sentApprox).toBeUndefined();
    }
    expect([state.souls, state.totalSoulsObtained].map(String)).toEqual(resources);
  });

  it('dates a ward report still on its way today, and invents no date for one that came', () => {
    const pending = migrateSave(v15Blob({ flagMarenDead: true }));
    expect(pending.state.wardAt).toBe(pending.state.calendar.at);
    const told = v15Blob({ flagMarenDead: true });
    const inbox = ((told.state as Record<string, unknown>).lifetime as { inbox: unknown[] }).inbox;
    inbox.push({ id: 'newsletter-ward', receivedAt: T0 + 550 * MIN, readAt: null });
    expect(migrateSave(told).state.wardAt).toBeUndefined();
  });

  it('survives missing counters, a clock wound back and malformed shapes', () => {
    const bare = migrateSave(v15Blob({ katabasisCount: undefined, startedAt: undefined }));
    expect(bare.state.calendar.at).toBe(Date.UTC(2015, 0, 1, 9));
    for (const e of bare.state.lifetime.inbox ?? []) expect(e.sentAt).toBe(bare.state.calendar.at);
    // The last tick reads earlier than the mail, and the start later than all of it.
    const back = migrateSave(v15Blob({ startedAt: T0 + 9000 * MIN, lastTickAt: T0 }));
    const dates = (back.state.lifetime.inbox ?? []).map((e) => e.sentAt);
    expect([...dates].sort((a, b) => a - b)).toEqual(dates);
    expect(migrateV15ToV16.migrate({ schemaVersion: 15 })).toEqual({ schemaVersion: 16 });
    const odd = migrateV15ToV16.migrate({
      schemaVersion: 15,
      state: { katabasisCount: '4', lifetime: { inbox: 'none' } },
    });
    expect(odd.state).toMatchObject({ calendar: { at: Date.UTC(2015, 0, 1, 9), carry: 0 } });
  });

  it('refuses a v16 save without a calendar rather than show the date of the host', () => {
    const { calendar: _calendar, ...state } = currentBlob().state as Record<string, unknown>;
    expect(() => migrateSave({ ...currentBlob(), state })).toThrow();
  });
});

describe('v16 → v17 migration (the inbox cut down and rewritten, ADR-046)', () => {
  const at = Date.UTC(2015, 5, 1, 9);
  const entry = (id: string, variant?: string, extra: Record<string, unknown> = {}) => ({
    id,
    receivedAt: 5,
    readAt: null,
    sentAt: at,
    ...(variant !== undefined ? { variant } : {}),
    ...extra,
  });
  const v16Blob = (inbox: unknown, emailArmedAt?: unknown): Record<string, unknown> => {
    const blob = currentBlob();
    const state = blob.state as Record<string, unknown>;
    return {
      ...blob,
      schemaVersion: 16,
      state: {
        ...state,
        souls: '777',
        lifetime: {
          ...(state.lifetime as Record<string, unknown>),
          inbox,
          ...(emailArmedAt !== undefined ? { emailArmedAt } : {}),
        },
      },
    };
  };
  /** This step alone: later ones pin what later rewrites touched. */
  const stepped = (blob: Record<string, unknown>) =>
    (migrateV16ToV17.migrate(blob).state as { souls: string; lifetime: Lifetime }) ?? {};
  interface Lifetime {
    readonly inbox: { id: string; variant?: string }[];
    readonly emailArmedAt?: Record<string, number>;
  }
  const migrated = (inbox: unknown[]) =>
    stepped(v16Blob(inbox)).lifetime.inbox.map((e) => [e.id, e.variant]);

  it('takes the retired emails and their timers out, and nothing else', () => {
    const state = stepped(
      v16Blob(
        [
          entry('gideon-1', undefined, { answeredReply: 0 }),
          entry('newsletter-broker', 'ordinary'),
          entry('newsletter-seismic', 'v15'),
          entry('gideon-office', 'ordinary'),
          entry('parish-pantry', 'crisis', { deleted: true }),
          entry('national-inquiry', 'ira'),
          entry('gideon-insurer', 'ordinary'),
          entry('fausto-4'),
        ],
        { 'newsletter-crime': 9, 'reuben-2': 11 },
      ),
    );
    expect(state.lifetime.inbox).toEqual([
      entry('gideon-1', undefined, { answeredReply: 0 }),
      entry('gideon-insurer', 'ordinary'),
      entry('fausto-4'),
    ]);
    expect(state.lifetime.emailArmedAt).toEqual({ 'reuben-2': 11 });
    expect(state.souls).toBe('777');
  });

  it('leaves in the inbox only what the catalog can render', () => {
    const kept = migrateSave(v16Blob(EMAIL_DEFS.map((d) => entry(d.id)))).state.lifetime.inbox;
    expect(kept).toHaveLength(EMAIL_DEFS.length);
  });

  it('pins every rewritten email to the words it was delivered with', () => {
    expect(
      migrated([
        entry('newsletter-local', 'strained'),
        entry('almanac-last', 'ordinary'),
        entry('reuben-1'),
        entry('fr-stahl-1', 'v15'),
        entry('fr-stahl-2', 'v15'),
        entry('fr-tom-1', 'after-gift'),
      ]),
    ).toEqual([
      ['newsletter-local', 'v16-strained'],
      ['almanac-last', 'v16-ordinary'],
      ['reuben-1', 'v16'],
      ['fr-stahl-1', 'v16'],
      ['fr-stahl-2', 'v15'],
      ['fr-tom-1', 'after-gift'],
    ]);
    // Each of those marks names a text the archive holds, whichever copy it was.
    const copies: Record<string, readonly (string | undefined)[]> = {
      'newsletter-local': ['ordinary', 'strained', 'crisis', 'v15'],
      'newsletter-ward': ['ordinary', 'delayed', 'notice', 'v15'],
      'almanac-fair': ['ordinary', 'crisis'],
      'almanac-bridge': ['ordinary'],
      'almanac-last': ['ordinary'],
      ...Object.fromEntries(
        [
          'fr-stahl-1',
          'fr-stahl-2',
          'fausto-3',
          'reuben-1',
          'reuben-2',
          'reuben-3',
          'reuben-4',
        ].map((id) => [id, [undefined, 'v15']]),
      ),
    };
    for (const [id, variants] of Object.entries(copies)) {
      for (const [, variant] of migrated(variants.map((v) => entry(id, v))) ?? []) {
        // The crisis fair has moved to an id of its own since (v17 → v18).
        const now = `${id}/${variant}` === 'almanac-fair/v16-crisis' ? 'almanac-fairground' : id;
        if (id === 'fausto-3') continue; // retired since (v19 → v20)
        expect(mailArchive[variant as string]?.[now as string], `${id}/${variant}`).toBeDefined();
      }
    }
  });

  it('survives a save without mail and malformed shapes', () => {
    expect(migrateV16ToV17.migrate({ schemaVersion: 16 })).toEqual({ schemaVersion: 17 });
    const odd = migrateV16ToV17.migrate({
      schemaVersion: 16,
      state: { lifetime: { inbox: 'none', emailArmedAt: null } },
    });
    expect(odd.state).toEqual({ lifetime: { inbox: 'none', emailArmedAt: null } });
  });
});

describe('v17 → v18 migration (the inbox rewritten again, ADR-047)', () => {
  const entry = (id: string, variant?: string, extra: Record<string, unknown> = {}) => ({
    id,
    receivedAt: 5,
    readAt: null,
    sentAt: Date.UTC(2015, 5, 1, 9),
    ...(variant !== undefined ? { variant } : {}),
    ...extra,
  });
  const v17Blob = (
    inbox: unknown,
    stateExtra: Record<string, unknown> = {},
  ): Record<string, unknown> => {
    const blob = currentBlob();
    const state = blob.state as Record<string, unknown>;
    return {
      ...blob,
      schemaVersion: 17,
      state: {
        ...state,
        ...stateExtra,
        lifetime: { ...(state.lifetime as Record<string, unknown>), inbox },
      },
    };
  };
  /** This step alone: later ones pin what later rewrites touched. */
  const migrated = (inbox: unknown[]) =>
    (
      migrateV17ToV18.migrate(v17Blob(inbox)).state as {
        lifetime: { inbox: { id: string; variant?: string }[] };
      }
    ).lifetime.inbox.map((e) => [e.id, e.variant]);
  /** Where a letter's archived words are found today: one has a new id since, one is retired. */
  const today = (id: string): string => (id === 'fausto-4' ? 'fausto-3-friend' : id);

  it('pins every rewritten email to the words it was delivered with, and nothing else', () => {
    expect(
      migrated([
        entry('gideon-1', undefined, { answeredReply: 0 }),
        entry('newsletter-local', 'strained'),
        entry('newsletter-ward', 'v16-notice'),
        entry('fr-tom-1', 'after-gift'),
        entry('fr-tom-1'),
        entry('fr-stahl-2', 'v15'),
        entry('parish-1', 'v15'),
        entry('fr-greaves-1', 'v15'),
        entry('almanac-bridge', 'ordinary'),
        entry('reuben-1'),
      ]),
    ).toEqual([
      ['gideon-1', 'v17'],
      ['newsletter-local', 'v17-strained'],
      ['newsletter-ward', 'v16-notice'],
      ['fr-tom-1', 'v17-after-gift'],
      ['fr-tom-1', undefined],
      ['fr-stahl-2', 'v15'],
      ['parish-1', 'v17'],
      ['fr-greaves-1', 'v15'],
      ['almanac-bridge', 'ordinary'],
      ['reuben-1', undefined],
    ]);
  });

  it('gives the crisis copy of the fair its own id, so that it never comes twice', () => {
    expect(
      migrated([entry('almanac-fair', 'crisis'), entry('almanac-fair', 'v16-crisis')]),
    ).toEqual([
      ['almanac-fairground', 'v17-crisis'],
      ['almanac-fairground', 'v16-crisis'],
    ]);
    expect(migrated([entry('almanac-fair', 'ordinary')])).toEqual([
      ['almanac-fair', 'v17-ordinary'],
    ]);
  });

  it('marks each with a text the archive holds, whichever copy it was', () => {
    // Every mark a v17 save could carry on each email.
    const kinds: Record<string, readonly (string | undefined)[]> = {
      'newsletter-local': [
        ...['ordinary', 'strained', 'crisis'].flatMap((k) => [k, `v16-${k}`]),
        'v15',
      ],
      'newsletter-ward': [
        ...['ordinary', 'delayed', 'notice'].flatMap((k) => [k, `v16-${k}`]),
        'v15',
      ],
      'almanac-fair': ['ordinary', 'crisis', 'v16-ordinary', 'v16-crisis'],
      'gideon-insurer': ['ordinary'],
      'gideon-renewal': ['ordinary'],
      'fr-tom-1': ['after-gift'],
      ...Object.fromEntries(
        ['fr-stahl-1', 'fr-stahl-2', 'fausto-3', 'reuben-3'].map((id) => [id, [undefined, 'v16']]),
      ),
      ...Object.fromEntries(
        ['gideon-1', 'gideon-2', 'gideon-3', 'gideon-4', 'fr-tom-2', 'bishop-crane']
          .concat(['parish-1', 'parish-2', 'parish-3', 'fausto-1', 'fausto-2', 'fausto-4'])
          .map((id) => [id, [undefined, 'v15']]),
      ),
    };
    const pinned = new Set<string>();
    for (const [id, variants] of Object.entries(kinds)) {
      for (const [now, variant] of migrated(variants.map((v) => entry(id, v))) ?? []) {
        if (now === 'fausto-3') continue;
        const key = today(now as string);
        expect(mailArchive[variant as string]?.[key], `${id}/${variant}`).toBeDefined();
        pinned.add(`${variant}/${key}`);
      }
    }
    // And the other way round: no text of v17 is archived that no save could be pinned to.
    for (const [variant, ids] of Object.entries(mailArchive)) {
      if (!variant.startsWith('v17')) continue;
      for (const id of Object.keys(ids ?? {})) expect(pinned).toContain(`${variant}/${id}`);
    }
  });

  it('lays no debuff on a save that already holds the old letter', () => {
    const state = deserializeGameState(migrateSave(v17Blob([entry('fr-stahl-2')])).state);
    expect(state.flagSmitten).toBeUndefined();
    expect(smittenActive(tick(state, 10).state)).toBe(false);
  });

  it('seeds the time played from the surface days of the calendar', () => {
    const at = (iso: number, katabasisCount: number) =>
      migrateSave(v17Blob([], { calendar: { at: iso, carry: 0 }, katabasisCount })).state
        .playSeconds;
    expect(at(Date.UTC(2015, 0, 1, 9), 0)).toBeUndefined();
    expect(at(Date.UTC(2015, 0, 3, 9), 0)).toBe(2 * 3600);
    expect(at(Date.UTC(2015, 4, 2, 9), 1)).toBe(3600);
  });

  it('survives a save without mail and malformed shapes', () => {
    expect(migrateV17ToV18.migrate({ schemaVersion: 17 })).toEqual({ schemaVersion: 18 });
    const odd = migrateV17ToV18.migrate({
      schemaVersion: 17,
      state: { calendar: 'never', lifetime: { inbox: [null, 4, { id: 7 }] } },
    });
    expect(odd.state).toEqual({ calendar: 'never', lifetime: { inbox: [null, 4, { id: 7 }] } });
  });
});

describe('v18 → v19 migration (Imperium no longer delegable)', () => {
  const v18Blob = (lifetime: Record<string, unknown>): Record<string, unknown> => {
    const base = currentBlob();
    return {
      ...base,
      schemaVersion: 18,
      state: { ...base.state, lifetime: { ...base.state.lifetime, ...lifetime } },
    };
  };

  it('returns acolytes on Imperium to idle and leaves the others at work', () => {
    const migrated = migrateSave(
      v18Blob({
        acolytes: [
          { id: 1, assignedAction: 'imperium', remainingSeconds: 4 },
          { id: 2, assignedAction: 'logismoi', remainingSeconds: 3 },
          { id: 3, assignedAction: null },
        ],
      }),
    );
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(deserializeGameState(migrated.state).lifetime.acolytes).toEqual([
      { id: 1, assignedAction: null, remainingSeconds: null },
      { id: 2, assignedAction: 'logismoi', remainingSeconds: 3 },
      { id: 3, assignedAction: null, remainingSeconds: null },
    ]);
  });

  it("keeps the player's own Imperium, in flight and repeating", () => {
    const own = {
      actionQueue: [{ actionId: 'imperium', remainingSeconds: 5 }],
      autoRepeat: ['imperium'],
    };
    const { lifetime } = deserializeGameState(migrateSave(v18Blob(own)).state);
    expect(lifetime.actionQueue).toEqual(own.actionQueue);
    expect(lifetime.autoRepeat).toEqual(own.autoRepeat);
  });

  it('survives malformed shapes', () => {
    expect(migrateV18ToV19.migrate({ schemaVersion: 18 })).toEqual({ schemaVersion: 19 });
    const odd = { lifetime: { acolytes: [null, 4, {}] } };
    expect(migrateV18ToV19.migrate({ schemaVersion: 18, state: odd }).state).toEqual(odd);
  });
});

describe('v19 → v20 migration (the inbox rewritten and re-timed, ADR-048)', () => {
  const entry = (id: string, variant?: string, extra: Record<string, unknown> = {}) => ({
    id,
    receivedAt: 5,
    readAt: null,
    sentAt: Date.UTC(2015, 5, 1, 9),
    ...(variant !== undefined ? { variant } : {}),
    ...extra,
  });
  const v19Blob = (
    inbox: unknown,
    stateExtra: Record<string, unknown> = {},
    lifetimeExtra: Record<string, unknown> = {},
  ): Record<string, unknown> => {
    const blob = currentBlob();
    const state = blob.state as Record<string, unknown>;
    return {
      ...blob,
      schemaVersion: 19,
      state: {
        ...state,
        ...stateExtra,
        lifetime: { ...(state.lifetime as Record<string, unknown>), inbox, ...lifetimeExtra },
      },
    };
  };
  const migrated = (inbox: unknown[]) =>
    migrateSave(v19Blob(inbox)).state.lifetime.inbox?.map((e) => [e.id, e.variant]);

  it('pins every rewritten email to the words it was delivered with, and nothing else', () => {
    expect(
      migrated([
        entry('gideon-1'),
        entry('gideon-2', 'v17'),
        entry('newsletter-local', 'ordinary'),
        entry('newsletter-local', 'v17-strained'),
        entry('newsletter-ward', 'v15'),
        entry('fr-tom-1', 'v15'),
        entry('parish-1'),
        entry('bishop-crane'),
        entry('fr-greaves-1', 'v15'),
        entry('fausto-5', 'v15'),
        entry('reuben-1', 'v16'),
        entry('reuben-2', undefined, { answeredReply: 1 }),
      ]),
    ).toEqual([
      ['gideon-1', 'v19'],
      ['gideon-2', 'v17'],
      ['newsletter-local', 'v19-ordinary'],
      ['newsletter-local', 'v17-strained'],
      ['newsletter-ward', 'v15'],
      ['fr-tom-1', 'v15'],
      ['parish-1', undefined],
      ['bishop-crane', undefined],
      ['fr-greaves-1', 'v15'],
      ['fausto-5', 'v19'],
      ['reuben-1', 'v16'],
      ['reuben-2', 'v19'],
    ]);
  });

  it('marks each with a text the archive holds, and the archive holds no other', () => {
    const ordinary = ['newsletter-local', 'newsletter-ward', 'gideon-insurer', 'gideon-renewal'];
    ordinary.push('almanac-fair', 'almanac-fairground', 'almanac-bridge', 'almanac-last');
    const sent = EMAIL_DEFS.map((d) => d.id)
      .filter((id) => !CURSED_EMAIL_IDS.includes(id))
      .concat('fausto-4');
    const pinned = new Set<string>();
    const kinds = sent.map((id) => entry(id, ordinary.includes(id) ? 'ordinary' : undefined));
    for (const [id, variant] of migrated(kinds) ?? []) {
      if (variant === undefined) continue; // not rewritten
      expect(mailArchive[variant]?.[id as string], `${id}/${variant}`).toBeDefined();
      pinned.add(`${variant}/${id}`);
    }
    const held = Object.entries(mailArchive)
      .filter(([variant]) => variant.startsWith('v19'))
      .flatMap(([variant, ids]) => Object.keys(ids ?? {}).map((id) => `${variant}/${id}`));
    expect(held.sort()).toEqual([...pinned].sort());
  });

  it("makes Fausto's fourth letter his third, curse and all, and retires the old third", () => {
    const { state } = migrateSave(
      v19Blob(
        [entry('fausto-3'), entry('fausto-4')],
        {},
        { flagFaustoCurse: true, emailArmedAt: { 'fausto-3': 4, 'fausto-4': 5, 'fausto-1': 6 } },
      ),
    );
    expect(state.lifetime.inbox).toEqual([entry('fausto-3-friend', 'v19')]);
    // The plate of the old third was seen, and stays so; a letter still due arms afresh.
    expect(state.lifetime.emailArmedAt).toEqual({ 'fausto-3': 4, 'fausto-4': 5 });
    const game = deserializeGameState(state);
    expect(deleteEmail(game, 'fausto-3-friend').lifetime.flagFaustoCurse).toBe(false);
  });

  it("turns Father Tom in a save that holds the Bishop's letter, so that the Church follows", () => {
    expect(migrateSave(v19Blob([])).state.flagFatherMad).toBeUndefined();
    let game = deserializeGameState(
      migrateSave(v19Blob([entry('bishop-crane', undefined, { deleted: true })])).state,
    );
    expect(game.flagFatherMad).toBe(true);
    for (let i = 0; i < 8 * 6; i += 1) game = tick(game, 10).state;
    expect(game.lifetime.inbox.map((e) => e.id)).toEqual(
      expect.arrayContaining(['fr-stahl-1', 'fausto-1']),
    );
  });

  it('renames Fraying and drops the mail gap', () => {
    const { state } = migrateSave(
      v19Blob([], { flagFraying: true, world: { stageAt: { 1: 9 }, mailGap: 300 } }),
    );
    expect(state.flagSmitten).toBe(true);
    expect(state).not.toHaveProperty('flagFraying');
    expect(state.world).toEqual({ stageAt: { 1: 9 } });
  });

  it('survives a save without mail and malformed shapes', () => {
    expect(migrateV19ToV20.migrate({ schemaVersion: 19 })).toEqual({ schemaVersion: 20 });
    const odd = { world: 'none', lifetime: { inbox: [null, 4, { id: 7 }], emailArmedAt: null } };
    expect(migrateV19ToV20.migrate({ schemaVersion: 19, state: odd }).state).toEqual({
      world: 'none',
      lifetime: { inbox: [null, 4, { id: 7 }] },
    });
  });
});
