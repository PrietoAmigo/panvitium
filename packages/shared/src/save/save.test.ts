import { describe, it, expect } from 'vitest';
import { createInitialState, bn, eq, type GameState } from '@panvitium/sim';
import {
  serializeGameState,
  deserializeGameState,
  serializedGameStateSchema,
  type SerializedGameState,
} from './state-schema.js';
import {
  saveBlobSchema,
  summarizeSave,
  newDeviceId,
  CURRENT_SCHEMA_VERSION,
  type SaveBlob,
} from './schema.js';

function makeBlob(state: GameState, saveVersion = 0): SaveBlob {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    saveVersion,
    lastTickAt: state.lastTickAt,
    deviceId: newDeviceId(),
    state: serializeGameState(state),
  };
}

describe('GameState serialization', () => {
  it('produces a form that passes the schema', () => {
    const serialized = serializeGameState(createInitialState('seed', 1000));
    expect(serializedGameStateSchema.safeParse(serialized).success).toBe(true);
  });

  it('round-trips a fresh state', () => {
    const original = createInitialState('seed', 1234);
    const back = deserializeGameState(serializeGameState(original));
    expect(eq(back.souls, original.souls)).toBe(true);
    expect(back.rngState).toBe(original.rngState);
    expect(back.lastTickAt).toBe(original.lastTickAt);
    expect(back.lifetime.reprobates).toEqual(original.lifetime.reprobates);
  });

  it('preserves huge BigNum values exactly across the wire', () => {
    const original = createInitialState('seed', 0);
    // souls far past 2^53, plus some Devotion and a sigil binding.
    const loaded: GameState = {
      ...original,
      souls: bn('1.23456789e120'),
      devotion: { ...original.devotion, ira: bn('1049760000') },
      sigilBindings: { 7: bn('500'), 32: bn('1e30') },
    };
    const back = deserializeGameState(serializeGameState(loaded));
    expect(eq(back.souls, loaded.souls)).toBe(true);
    expect(eq(back.devotion.ira, bn('1049760000'))).toBe(true);
    expect(eq(back.sigilBindings[7]!, bn('500'))).toBe(true);
    expect(eq(back.sigilBindings[32]!, bn('1e30'))).toBe(true);
  });

  it('handles the default Indagatio investment percentage (additive-optional, ADR-023)', () => {
    // (a) A fresh state's percentage is 0 and is OMITTED from the wire; (b) a save without the
    // field loads as 0; (c) a set percentage round-trips exactly.
    const fresh = serializeGameState(createInitialState('seed', 0));
    expect('indagatioInvestPercent' in fresh.lifetime).toBe(false);
    expect(deserializeGameState(fresh).lifetime.indagatioInvestPercent).toBe(0);

    const original = createInitialState('seed', 0);
    const invested: GameState = {
      ...original,
      lifetime: { ...original.lifetime, indagatioInvestPercent: 14 },
    };
    const wire = serializeGameState(invested);
    expect(wire.lifetime.indagatioInvestPercent).toBe(14);
    expect(deserializeGameState(wire).lifetime.indagatioInvestPercent).toBe(14);
  });

  it('rejects an investment percentage outside 0–100 or not whole', () => {
    const wire = serializeGameState(createInitialState('seed', 0));
    const withPercent = (p: number): unknown => ({
      ...wire,
      lifetime: { ...wire.lifetime, indagatioInvestPercent: p },
    });
    expect(serializedGameStateSchema.safeParse(withPercent(100)).success).toBe(true);
    expect(serializedGameStateSchema.safeParse(withPercent(101)).success).toBe(false);
    expect(serializedGameStateSchema.safeParse(withPercent(-1)).success).toBe(false);
    expect(serializedGameStateSchema.safeParse(withPercent(2.5)).success).toBe(false);
  });
});

describe('SaveBlob envelope', () => {
  it('validates a well-formed blob and survives a JSON round-trip', () => {
    const blob = makeBlob(createInitialState('seed', 9999), 3);
    expect(saveBlobSchema.safeParse(blob).success).toBe(true);
    const reparsed = saveBlobSchema.safeParse(JSON.parse(JSON.stringify(blob)));
    expect(reparsed.success).toBe(true);
  });

  it('rejects a wrong schema version and a missing deviceId', () => {
    const blob = makeBlob(createInitialState('seed', 0));
    expect(saveBlobSchema.safeParse({ ...blob, schemaVersion: 99 }).success).toBe(false);
    const { deviceId: _omit, ...withoutDevice } = blob;
    expect(saveBlobSchema.safeParse(withoutDevice).success).toBe(false);
  });

  it('summarizes a save for the conflict chooser', () => {
    const blob = makeBlob(createInitialState('seed', 5), 5);
    const summary = summarizeSave(blob);
    expect(summary.saveVersion).toBe(5);
    expect(summary.souls).toBe('0');
  });

  it('stays far under the 100 KB save budget for a fresh game (ADR-006)', () => {
    const bytes = JSON.stringify(makeBlob(createInitialState('seed', 0))).length;
    expect(bytes).toBeLessThan(100 * 1024);
  });
});

describe('reprobate-dynamics pools — ADR-023 additive-optional', () => {
  it('a v1 save without pool fields loads with pools defaulting to 0', () => {
    const fresh = createInitialState('seed', 0);
    const serialized = serializeGameState(fresh);
    // Strip the pool fields entirely — this simulates a save written by a pre-pool build.
    const { generationPool, suicidePool, murderPool, ...lifetimeMinusPools } = serialized.lifetime;
    void generationPool;
    void suicidePool;
    void murderPool;
    const oldShape = { ...serialized, lifetime: lifetimeMinusPools };
    // Schema accepts it (fields are optional) and the loader fills the runtime defaults.
    const parsed = serializedGameStateSchema.safeParse(oldShape);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data);
    expect(back.lifetime.generationPool).toBe(0);
    expect(back.lifetime.suicidePool).toBe(0);
    expect(back.lifetime.murderPool).toBe(0);
  });

  it('a fresh save omits zero-valued pool fields from the wire (compact)', () => {
    const serialized = serializeGameState(createInitialState('seed', 0));
    // Wire shape stays identical to the pre-pool form for fresh games — keys not present.
    expect('generationPool' in serialized.lifetime).toBe(false);
    expect('suicidePool' in serialized.lifetime).toBe(false);
    expect('murderPool' in serialized.lifetime).toBe(false);
  });

  it('non-zero pools round-trip through the wire correctly', () => {
    const fresh = createInitialState('seed', 0);
    const withPools: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        generationPool: 0.5,
        suicidePool: 0.97,
        murderPool: 0.001,
      },
    };
    const back = deserializeGameState(serializeGameState(withPools));
    expect(back.lifetime.generationPool).toBeCloseTo(0.5, 10);
    expect(back.lifetime.suicidePool).toBeCloseTo(0.97, 10);
    expect(back.lifetime.murderPool).toBeCloseTo(0.001, 10);
  });

  it('schemaVersion is v18 (the inbox rewritten a second time bumped it again)', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(18);
  });
});

describe('call buffs (calls-in) — ADR-023 additive-optional round-trip', () => {
  it('a fresh save omits callBuffs from the wire; absent loads as []', () => {
    const serialized = serializeGameState(createInitialState('seed', 0));
    expect('callBuffs' in serialized.lifetime).toBe(false);
    expect(deserializeGameState(serialized).lifetime.callBuffs).toEqual([]);
  });

  it('active buffs round-trip (field / factor / remaining)', () => {
    const fresh = createInitialState('seed', 0);
    const withBuffs: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        callBuffs: [
          { field: 'goldGainMul', factor: 1.33, remainingSeconds: 3600 },
          { field: 'desidiaGainMul', factor: 3, remainingSeconds: 28800 },
        ],
      },
    };
    const back = deserializeGameState(serializeGameState(withBuffs)).lifetime.callBuffs;
    expect(back).toEqual([
      { field: 'goldGainMul', factor: 1.33, remainingSeconds: 3600 },
      { field: 'desidiaGainMul', factor: 3, remainingSeconds: 28800 },
    ]);
  });

  it('the source tag and full duration round-trip; a buff without them stays without', () => {
    const fresh = createInitialState('seed', 0);
    const withBuffs: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        callBuffs: [
          {
            field: 'reprobateGenMul',
            factor: 2,
            remainingSeconds: 1800,
            durationSec: 3600,
            sourceId: 'the-shipment',
          },
          { field: 'goldGainMul', factor: 1.33, remainingSeconds: 600 },
        ],
      },
    };
    const serialized = serializeGameState(withBuffs);
    // An untagged (pre-source) buff carries no sourceId/durationSec keys on the wire.
    expect(serialized.lifetime.callBuffs?.[1]).toEqual({
      field: 'goldGainMul',
      factor: 1.33,
      remainingSeconds: 600,
    });
    expect(deserializeGameState(serialized).lifetime.callBuffs).toEqual(
      withBuffs.lifetime.callBuffs,
    );
  });

  it('drops a buff whose field a newer save introduced (unknown target)', () => {
    const serialized = serializeGameState(createInitialState('seed', 0));
    const withUnknown = {
      ...serialized,
      lifetime: {
        ...serialized.lifetime,
        callBuffs: [
          { field: 'goldGainMul', factor: 2, remainingSeconds: 100 },
          { field: 'someFutureField', factor: 2, remainingSeconds: 100 },
        ],
      },
    };
    const parsed = serializedGameStateSchema.safeParse(withUnknown);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data).lifetime.callBuffs;
    expect(back).toHaveLength(1);
    expect(back[0]!.field).toBe('goldGainMul');
  });
});

describe('inbox reply / delete — ADR-023 additive-optional round-trip', () => {
  it('answeredReply + deleted survive the wire; untouched mail carries neither (defaults omitted)', () => {
    const fresh = createInitialState('seed', 0);
    const withMail: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        inbox: [
          { id: 'welcome', receivedAt: 10, readAt: 20, sentAt: 0, answeredReply: 2 },
          { id: 'class-action', receivedAt: 30, readAt: null, sentAt: 0, deleted: true },
          { id: 'first-business', receivedAt: 40, readAt: null, sentAt: 0 },
        ],
      },
    };
    const back = deserializeGameState(serializeGameState(withMail)).lifetime.inbox;
    expect(back.find((e) => e.id === 'welcome')!.answeredReply).toBe(2);
    expect(back.find((e) => e.id === 'class-action')!.deleted).toBe(true);
    const plain = back.find((e) => e.id === 'first-business')!;
    expect(plain.answeredReply).toBeUndefined();
    expect(plain.deleted).toBeUndefined();
  });
});

describe('emptyHandedWarned — ADR-023 additive-optional round-trip', () => {
  it('round-trips when set; omitted from the wire (and absent ≡ false) otherwise', () => {
    const fresh = createInitialState('seed', 0);
    expect('emptyHandedWarned' in serializeGameState(fresh)).toBe(false);
    expect(deserializeGameState(serializeGameState(fresh)).emptyHandedWarned).toBeUndefined();

    const warned: GameState = { ...fresh, emptyHandedWarned: true };
    const wire = serializeGameState(warned);
    expect(wire.emptyHandedWarned).toBe(true);
    expect(deserializeGameState(wire).emptyHandedWarned).toBe(true);
  });
});

describe('firstDescentSeen — optional round-trip', () => {
  it('round-trips when set; omitted from the wire (and absent ≡ false) otherwise', () => {
    const fresh = createInitialState('seed', 0);
    expect('firstDescentSeen' in serializeGameState(fresh)).toBe(false);
    expect(deserializeGameState(serializeGameState(fresh)).firstDescentSeen).toBeUndefined();

    const seen: GameState = { ...fresh, firstDescentSeen: true };
    const wire = serializeGameState(seen);
    expect(wire.firstDescentSeen).toBe(true);
    expect(deserializeGameState(wire).firstDescentSeen).toBe(true);
  });
});

describe('flagDoppelgaengerSeen — ADR-023 additive-optional round-trip', () => {
  it('round-trips when set; omitted from the wire (and absent ≡ false) otherwise', () => {
    const fresh = createInitialState('seed', 0);
    expect('flagDoppelgaengerSeen' in serializeGameState(fresh)).toBe(false);
    expect(deserializeGameState(serializeGameState(fresh)).flagDoppelgaengerSeen).toBeUndefined();

    const seen: GameState = { ...fresh, flagDoppelgaengerSeen: true };
    const wire = serializeGameState(seen);
    expect(wire.flagDoppelgaengerSeen).toBe(true);
    expect(deserializeGameState(wire).flagDoppelgaengerSeen).toBe(true);
  });
});

describe('callsPlaced + flagMarenDead — ADR-023 additive-optional round-trip', () => {
  it('(a/b) a fresh save omits both from the wire, and absent ≡ empty / false at load', () => {
    const fresh = createInitialState('seed', 0);
    const wire = serializeGameState(fresh);
    expect('callsPlaced' in wire).toBe(false);
    expect('flagMarenDead' in wire).toBe(false);
    const back = deserializeGameState(wire);
    expect(back.callsPlaced).toBeUndefined();
    expect(back.flagMarenDead).toBeUndefined();
    expect('callsPlaced' in serializeGameState({ ...fresh, callsPlaced: [] })).toBe(false);
  });

  it('(c) populated values round-trip exactly', () => {
    const played: GameState = {
      ...createInitialState('seed', 0),
      callsPlaced: ['the-rectory'],
      flagMarenDead: true,
    };
    const wire = serializeGameState(played);
    expect(wire.callsPlaced).toEqual(['the-rectory']);
    expect(wire.flagMarenDead).toBe(true);
    const back = deserializeGameState(wire);
    expect(back.callsPlaced).toEqual(['the-rectory']);
    expect(back.flagMarenDead).toBe(true);
  });
});

describe('callsAnswered — ADR-023 additive-optional round-trip', () => {
  it('(a/b) a fresh save omits it from the wire, and absent ≡ empty at load', () => {
    const fresh = createInitialState('seed', 0);
    expect('callsAnswered' in serializeGameState(fresh)).toBe(false);
    expect(deserializeGameState(serializeGameState(fresh)).callsAnswered).toBeUndefined();
    // An explicit empty list is written as absent too (the minimal wire form).
    expect('callsAnswered' in serializeGameState({ ...fresh, callsAnswered: [] })).toBe(false);
  });

  it('(c) a populated list round-trips exactly, in order', () => {
    const answered: GameState = {
      ...createInitialState('seed', 0),
      callsAnswered: ['succubus', 'the-cycle-turns'],
    };
    const wire = serializeGameState(answered);
    expect(wire.callsAnswered).toEqual(['succubus', 'the-cycle-turns']);
    expect(deserializeGameState(wire).callsAnswered).toEqual(['succubus', 'the-cycle-turns']);
  });
});

describe('desidia + desidiaActive — ADR-033 additive-optional round-trip', () => {
  it('(a/b) a fresh save omits both from the wire (absent ≡ 0 / false)', () => {
    const fresh = createInitialState('seed', 0);
    const wire = serializeGameState(fresh);
    expect('desidia' in wire).toBe(false);
    expect('desidiaActive' in wire).toBe(false);
    const back = deserializeGameState(wire);
    expect(back.desidia).toBe(0);
    expect(back.desidiaActive).toBeUndefined();
  });

  it('(c) a banked desidia value and an active Desidia round-trip exactly', () => {
    const s: GameState = {
      ...createInitialState('seed', 0),
      desidia: 42.5,
      desidiaActive: true,
    };
    const wire = serializeGameState(s);
    expect(wire.desidia).toBe(42.5);
    expect(wire.desidiaActive).toBe(true);
    const back = deserializeGameState(wire);
    expect(back.desidia).toBe(42.5);
    expect(back.desidiaActive).toBe(true);
  });
});

describe('the reserve + contracts + account fields — ADR-023 additive-optional (a/b/c round-trip)', () => {
  it('(a) a save without the account fields loads with an empty, unopened account', () => {
    const fresh = createInitialState('seed', 0);
    const serialized = serializeGameState(fresh);
    // Strip the optional fields entirely — simulates an older minimal save.
    const { hoard, syngraphae, generationPool, suicidePool, murderPool, ...rest } =
      serialized.lifetime;
    void hoard;
    void syngraphae;
    void generationPool;
    void suicidePool;
    void murderPool;
    const oldShape = { ...serialized, lifetime: rest };
    const parsed = serializedGameStateSchema.safeParse(oldShape);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data);
    expect(back.lifetime.hoard.toNumber()).toBe(0);
    expect(back.lifetime.syngraphae).toEqual([]);
    expect(back.lifetime.accountAge).toBeUndefined();
    expect(back.lifetime.accountIncome).toBeUndefined();
    expect(back.lifetime.safeItem).toBeUndefined();
    expect(back.lifetime.assetTracingElapsed).toBeUndefined();
    expect(back.lifetime.reprobates).toBe(0);
  });

  it('(b) a fresh save omits the empty reserve, contracts and account fields from the wire', () => {
    const serialized = serializeGameState(createInitialState('seed', 0));
    expect('hoard' in serialized.lifetime).toBe(false);
    expect('syngraphae' in serialized.lifetime).toBe(false);
    expect('accountAge' in serialized.lifetime).toBe(false);
    expect('accountIncome' in serialized.lifetime).toBe(false);
    expect('safeItem' in serialized.lifetime).toBe(false);
    expect('assetTracingElapsed' in serialized.lifetime).toBe(false);
    expect('hoardAtDescent' in serialized.lifetime).toBe(false);
    expect('maleficiaPrices' in serialized.lifetime).toBe(false);
    expect('handOfGloryRemaining' in serialized.lifetime).toBe(false);
    expect('defixio' in serialized.lifetime).toBe(false);
  });

  it('rolled maleficiaPrices round-trip through the wire; absent → empty default', () => {
    const fresh = createInitialState('seed', 0);
    const withPrices: GameState = {
      ...fresh,
      lifetime: { ...fresh.lifetime, maleficiaPrices: { obsidian_mirror: 14210, red_robe: 640 } },
    };
    const back = deserializeGameState(serializeGameState(withPrices));
    expect(back.lifetime.maleficiaPrices).toEqual({ obsidian_mirror: 14210, red_robe: 640 });
    // A save that predates rolled pricing deserializes to an empty map.
    const wire = serializeGameState(fresh);
    expect(back.lifetime).toBeDefined();
    expect(deserializeGameState(wire).lifetime.maleficiaPrices).toEqual({});
  });

  it('(c) a populated reserve, contracts, account clock, income, safe and tracing clock round-trip', () => {
    const fresh = createInitialState('seed', 0);
    const withVault: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        hoard: bn('1.5e42'),
        syngraphae: ['long-term', 'vesting', 'custody-vip'],
        accountAge: 5432.1,
        accountIncome: bn('7.25e12'),
        safeItem: 'codex_gigas',
        assetTracingElapsed: 77.5,
        maleficiaBuffs: { hand_of_glory: 1234, defixio: 42 },
      },
    };
    const wire = serializeGameState(withVault);
    const back = deserializeGameState(wire);
    expect(eq(back.lifetime.hoard, bn('1.5e42'))).toBe(true);
    expect(back.lifetime.syngraphae).toEqual(['long-term', 'vesting', 'custody-vip']);
    expect(back.lifetime.accountAge).toBe(5432.1);
    expect(eq(back.lifetime.accountIncome!, bn('7.25e12'))).toBe(true);
    expect(back.lifetime.safeItem).toBe('codex_gigas');
    expect(back.lifetime.assetTracingElapsed).toBe(77.5);
    expect(back.lifetime.maleficiaBuffs).toEqual({ hand_of_glory: 1234, defixio: 42 });
  });
});

describe('Acolyte schema — additive-optional remainingSeconds', () => {
  it('an old save where acolyte rows lack remainingSeconds loads with the timer at null', () => {
    const fresh = createInitialState('seed', 0);
    const serialized = serializeGameState(fresh);
    // Inject a synthetic pre-timer acolyte row (no remainingSeconds field on the wire).
    const lifetime = {
      ...serialized.lifetime,
      acolytes: [{ id: 1, assignedAction: null }],
    };
    const parsed = serializedGameStateSchema.safeParse({ ...serialized, lifetime });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data);
    expect(back.lifetime.acolytes).toHaveLength(1);
    expect(back.lifetime.acolytes[0]!.remainingSeconds).toBeNull();
  });

  it('a fresh save with no acolytes does not put remainingSeconds keys on the wire', () => {
    const serialized = serializeGameState(createInitialState('seed', 0));
    // No acolytes at all → array is empty → nothing to check on the entries themselves.
    expect(serialized.lifetime.acolytes).toEqual([]);
  });

  it('an acolyte mid-cycle round-trips its timer exactly', () => {
    const fresh = createInitialState('seed', 0);
    const withTimer: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        acolytes: [
          { id: 1, assignedAction: 'indagatio', remainingSeconds: 4321.5 },
          { id: 2, assignedAction: null, remainingSeconds: null },
        ],
      },
    };
    const wire = serializeGameState(withTimer);
    // Idle acolyte omits the timer key (additive-optional discipline).
    expect('remainingSeconds' in wire.lifetime.acolytes[0]!).toBe(true);
    expect('remainingSeconds' in wire.lifetime.acolytes[1]!).toBe(false);
    const back = deserializeGameState(wire);
    expect(back.lifetime.acolytes[0]!.remainingSeconds).toBe(4321.5);
    expect(back.lifetime.acolytes[1]!.remainingSeconds).toBeNull();
  });
});

describe('the ceremony toggles — removed with Panvitium (v14 → v15, ADR-039)', () => {
  it('no save carries activeToggles or toggleDurations any more', () => {
    const wire = serializeGameState(createInitialState('seed', 0));
    expect('activeToggles' in wire.lifetime).toBe(false);
    expect('toggleDurations' in wire.lifetime).toBe(false);
    const back = deserializeGameState(wire).lifetime as unknown as Record<string, unknown>;
    expect('activeToggles' in back).toBe(false);
    expect('toggleDurations' in back).toBe(false);
  });
});

describe('invocationRunners — removed with the runner channel (v8 → v9, ADR-036)', () => {
  it('no save carries a runner-timer map any more', () => {
    const fresh = createInitialState('seed', 0);
    const live: GameState = {
      ...fresh,
      lifetime: { ...fresh.lifetime, invocations: { familiar: 1 } },
    };
    expect('invocationRunners' in serializeGameState(live).lifetime).toBe(false);
    expect('invocationRunners' in deserializeGameState(serializeGameState(live)).lifetime).toBe(
      false,
    );
  });
});

describe('invocationDurations — ADR-023 additive-optional', () => {
  it('a save predating apex durations loads with an empty map', () => {
    const fresh = createInitialState('seed', 0);
    const serialized = serializeGameState(fresh);
    const { invocationDurations, ...rest } = serialized.lifetime;
    void invocationDurations;
    const parsed = serializedGameStateSchema.safeParse({ ...serialized, lifetime: rest });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data);
    expect(back.lifetime.invocationDurations).toEqual({});
  });

  it('a fresh save omits invocationDurations from the wire', () => {
    const serialized = serializeGameState(createInitialState('seed', 0));
    expect('invocationDurations' in serialized.lifetime).toBe(false);
  });

  it('an active Aurevora round-trips its duration counter exactly', () => {
    const fresh = createInitialState('seed', 0);
    const live: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        invocations: { aurevora: 1 },
        invocationDurations: { aurevora: 12.5 },
      },
    };
    const wire = serializeGameState(live);
    expect(wire.lifetime.invocationDurations).toEqual({ aurevora: 12.5 });
    const back = deserializeGameState(wire);
    expect(back.lifetime.invocationDurations.aurevora).toBe(12.5);
  });
});

describe('apex Katabasis-modifier flags + Erinyes stacks — ADR-023 additive-optional', () => {
  it('a save predating the apex Katabasis modifiers loads with falsy/zero defaults', () => {
    const fresh = createInitialState('seed', 0);
    const serialized = serializeGameState(fresh);
    // No fields set on a fresh save — omitted from the wire.
    expect('pendingErinyes' in serialized.lifetime).toBe(false);
    expect('pendingAstiwihad' in serialized.lifetime).toBe(false);
    expect('apexInvoked' in serialized.lifetime).toBe(false);
    expect('erinyesEfficiencyStacks' in serialized).toBe(false);
    // And the deserializer defaults them when absent.
    const back = deserializeGameState(serialized);
    expect(back.lifetime.pendingErinyes ?? false).toBe(false);
    expect(back.lifetime.pendingAstiwihad ?? false).toBe(false);
    expect(back.lifetime.apexInvoked ?? null).toBe(null);
    expect(back.erinyesEfficiencyStacks ?? 0).toBe(0);
  });

  it('a mid-flight Erinyes (kill-all, pending commit) round-trips its flags + apex kind', () => {
    const fresh = createInitialState('seed', 0);
    const live: GameState = {
      ...fresh,
      erinyesEfficiencyStacks: 2,
      lifetime: {
        ...fresh.lifetime,
        invocations: { erinyes: 1 },
        pendingErinyes: true,
        apexInvoked: 'erinyes',
      },
    };
    const wire = serializeGameState(live);
    expect(wire.lifetime.pendingErinyes).toBe(true);
    expect(wire.lifetime.apexInvoked).toBe('erinyes');
    expect(wire.erinyesEfficiencyStacks).toBe(2);
    const back = deserializeGameState(wire);
    expect(back.lifetime.pendingErinyes).toBe(true);
    expect(back.lifetime.apexInvoked).toBe('erinyes');
    expect(back.erinyesEfficiencyStacks).toBe(2);
  });
});

describe('eternalDevotion + startedAt — ADR-023 additive-optional', () => {
  it('a pre-Eternal save without the fields loads with ZERO devotion and startedAt = lastTickAt', () => {
    const fresh = createInitialState('seed', 4_000);
    const serialized = serializeGameState(fresh);
    const { eternalDevotion, startedAt, ...rest } = serialized;
    void eternalDevotion;
    void startedAt;
    const parsed = serializedGameStateSchema.safeParse(rest);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data);
    expect(back.eternalDevotion.toNumber()).toBe(0);
    expect(back.startedAt).toBe(back.lastTickAt);
  });

  it('a fresh save omits eternalDevotion but always emits startedAt', () => {
    const serialized = serializeGameState(createInitialState('seed', 4_000));
    expect('eternalDevotion' in serialized).toBe(false);
    expect(serialized.startedAt).toBe(4_000);
  });

  it('round-trips a populated eternalDevotion and a distinct startedAt', () => {
    const fresh = createInitialState('seed', 4_000);
    const live: GameState = {
      ...fresh,
      eternalDevotion: bn(1_234_567),
      lastTickAt: 4_000 + 90_000,
    };
    const wire = serializeGameState(live);
    expect(wire.eternalDevotion).toBeDefined();
    const back = deserializeGameState(wire);
    expect(back.eternalDevotion.toNumber()).toBe(1_234_567);
    expect(back.startedAt).toBe(4_000);
    expect(back.lastTickAt).toBe(94_000);
  });
});

describe('achievements + katabasisCount — ADR-023 additive-optional', () => {
  it('a save predating achievements loads with [] and 0', () => {
    const fresh = createInitialState('seed', 4_000);
    const serialized = serializeGameState(fresh);
    const { achievements, katabasisCount, ...rest } = serialized;
    void achievements;
    void katabasisCount;
    const parsed = serializedGameStateSchema.safeParse(rest);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const back = deserializeGameState(parsed.data);
    expect(back.achievements).toEqual([]);
    expect(back.katabasisCount).toBe(0);
  });

  it('a fresh save omits both (empty/zero)', () => {
    const serialized = serializeGameState(createInitialState('seed', 4_000));
    expect('achievements' in serialized).toBe(false);
    expect('katabasisCount' in serialized).toBe(false);
  });

  it('round-trips populated achievements and a descent count', () => {
    const fresh = createInitialState('seed', 4_000);
    const live: GameState = {
      ...fresh,
      achievements: ['first_harvest', 'semet'],
      katabasisCount: 3,
    };
    const back = deserializeGameState(serializeGameState(live));
    expect(back.achievements).toEqual(['first_harvest', 'semet']);
    expect(back.katabasisCount).toBe(3);
  });
});

describe('inKatabasis — ADR-023 additive-optional freeze flag', () => {
  it('a fresh / non-descent save omits the flag from the wire', () => {
    const serialized = serializeGameState(createInitialState('seed', 5_000));
    expect('inKatabasis' in serialized).toBe(false);
  });

  it('a save written mid-descent round-trips the flag as true', () => {
    const fresh = createInitialState('seed', 5_000);
    const mid: GameState = { ...fresh, inKatabasis: true };
    const serialized = serializeGameState(mid);
    expect(serialized.inKatabasis).toBe(true);
    expect(deserializeGameState(serialized).inKatabasis).toBe(true);
  });

  it('an old save without the flag loads as not-in-Katabasis (absent ⇒ false)', () => {
    const serialized = serializeGameState(createInitialState('seed', 5_000));
    const back = deserializeGameState(serialized);
    expect(back.inKatabasis).not.toBe(true);
  });
});

describe('inbox — ADR-023 additive-optional impact-feedback mail (5.2)', () => {
  it('omits the inbox from the wire when empty', () => {
    const serialized = serializeGameState(createInitialState('seed', 5_000));
    expect('inbox' in serialized.lifetime).toBe(false);
  });

  it('round-trips delivered emails with their read state', () => {
    const fresh = createInitialState('seed', 5_000);
    const withMail: GameState = {
      ...fresh,
      lifetime: {
        ...fresh.lifetime,
        inbox: [
          { id: 'welcome', receivedAt: 1000, readAt: 2000, sentAt: 0 },
          { id: 'class-action', receivedAt: 3000, readAt: null, sentAt: 0 },
        ],
      },
    };
    const back = deserializeGameState(serializeGameState(withMail));
    expect(back.lifetime.inbox).toHaveLength(2);
    expect(back.lifetime.inbox[0]!.id).toBe('welcome');
    expect(back.lifetime.inbox[0]!.readAt).toBe(2000);
    expect(back.lifetime.inbox[1]!.readAt).toBeNull();
  });

  it('loads an old save without the inbox as an empty inbox', () => {
    const back = deserializeGameState(serializeGameState(createInitialState('seed', 5_000)));
    expect(back.lifetime.inbox).toEqual([]);
  });
});

describe('the fictional calendar on the wire (ADR-044, ADR-045)', () => {
  it('round-trips the calendar, the world and every frozen part of an email', () => {
    const base = createInitialState('seed', 1_000);
    const state: GameState = {
      ...base,
      calendar: { at: Date.UTC(2019, 1, 28, 9), carry: 0.25 },
      world: {
        stageAt: { 1: Date.UTC(2016, 0, 1), 2: Date.UTC(2017, 0, 1) },
        mailGap: 61.5,
        departureSin: 'ira',
      },
      wardAt: Date.UTC(2018, 0, 1, 3),
      playSeconds: 5400.5,
      flagFraying: true,
      lifetime: {
        ...base.lifetime,
        inbox: [
          {
            id: 'newsletter-ward',
            receivedAt: 10,
            readAt: null,
            sentAt: Date.UTC(2018, 4, 1),
            sentApprox: true,
            variant: 'delayed',
            vars: { ward: Date.UTC(2018, 0, 1, 3) },
            answeredReply: 0,
            answeredOn: Date.UTC(2018, 4, 2),
          },
        ],
      },
    };
    const wire = JSON.parse(JSON.stringify(serializeGameState(state))) as SerializedGameState;
    expect(deserializeGameState(wire)).toEqual(state);
  });

  it('omits the time played and Fraying from a fresh save, and reads them absent', () => {
    const wire = serializeGameState(createInitialState('s', 0));
    expect(wire).not.toHaveProperty('playSeconds');
    expect(wire).not.toHaveProperty('flagFraying');
    expect(deserializeGameState(wire).playSeconds).toBe(0);
    expect(deserializeGameState(wire).flagFraying).toBeUndefined();
  });

  it('omits an empty world, but never the date', () => {
    const wire = serializeGameState(createInitialState('seed', 1_000));
    expect('world' in wire).toBe(false);
    expect(wire.calendar).toEqual({ at: Date.UTC(2015, 0, 1, 9), carry: 0 });
    expect(deserializeGameState(wire).world).toEqual({ stageAt: {}, mailGap: 0 });
  });
});
