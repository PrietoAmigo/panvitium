/**
 * The JSON-safe ("wire") form of the sim's GameState, plus the bridge between the runtime
 * state (BigNum = Decimal) and this serialized form (BigNum = string). break_infinity's string
 * form round-trips exactly, so no precision is lost across save/load (ADR-005/006/010).
 *
 * GameState itself lives in @panvitium/sim; this module owns how it crosses the wire.
 */
import { z } from 'zod';
import {
  type GameState,
  type ReceivedEmail,
  type Sin,
  type SigilId,
  type BigNum,
  SINS,
  serializeBigNum,
  deserializeBigNum,
  isCallBuffField,
} from '@panvitium/sim';

/** A BigNum on the wire: break_infinity's exact string form (e.g. "0", "1.5e300"). */
const bigNumString = z.string().min(1);

/** Build a Zod object schema with one entry per key in `keys`, all sharing `value`. */
function recordOf<K extends string, V extends z.ZodTypeAny>(
  keys: readonly K[],
  value: V,
): z.ZodObject<Record<K, V>> {
  const shape = {} as Record<K, V>;
  for (const k of keys) shape[k] = value;
  return z.object(shape);
}

const acolyteSchema = z.object({
  id: z.number().int(),
  assignedAction: z.string().nullable(),
  /**
   * Cycle timer for a delegated action (02 §10). Additive-optional per ADR-023: old saves
   * without this field load with the timer at null (idle). Serialized only when non-null to
   * keep the wire compact.
   */
  remainingSeconds: z.number().nullable().optional(),
});

const actionTimerSchema = z.object({
  actionId: z.string(),
  remainingSeconds: z.number(),
  target: z.string().optional(),
  // Gold actually paid at startAction (Emptio refund basis). Additive-optional (ADR-023): absent
  // on older saves' in-flight timers, which fall back to recomputing the price at resolution.
  paidGold: z.number().nonnegative().optional(),
});

// One active incoming-call timed buff (docs/PANVITIUM-CALLS-IN.md): a multiplier on `field` with the
// seconds it has left. `field` is a string on the wire; the deserializer drops any it doesn't know.
const callBuffSchema = z.object({
  field: z.string(),
  factor: z.number().positive(),
  remainingSeconds: z.number().nonnegative(),
  // The answered call it came from and its full length (the buffs HUD's name and ring).
  // Additive-optional (ADR-023): absent on buffs granted before sources were recorded.
  sourceId: z.string().optional(),
  durationSec: z.number().positive().optional(),
});

const inboxEntrySchema = z.object({
  id: z.string(),
  receivedAt: z.number().int(),
  readAt: z.number().int().nullable(),
  // Reply/delete bookkeeping. Additive-optional (ADR-023): absent on pre-reply saves.
  answeredReply: z.number().int().nullable().optional(),
  deleted: z.boolean().optional(),
  // The date in the game's world the email was sent (ADR-044), in civil ms. Required since v16:
  // there is no fallback that could show a real year in its place.
  sentAt: z.number().int(),
  // Frozen at delivery: whether the date is a migration's estimate, which copy was sent, and the
  // numbers it quotes. Then the date of the reply. All optional; omitted from the wire when absent.
  sentApprox: z.boolean().optional(),
  variant: z.string().optional(),
  vars: z.record(z.string(), z.number()).optional(),
  answeredOn: z.number().int().optional(),
});

/** An inbox entry's fields in either direction: the wire form and the runtime form are the same. */
function copyInboxEntry(e: ReceivedEmail | z.infer<typeof inboxEntrySchema>): ReceivedEmail {
  return {
    id: e.id,
    receivedAt: e.receivedAt,
    readAt: e.readAt,
    ...(e.answeredReply != null ? { answeredReply: e.answeredReply } : {}),
    ...(e.deleted ? { deleted: true } : {}),
    sentAt: e.sentAt,
    ...(e.sentApprox === true ? { sentApprox: true } : {}),
    ...(e.variant !== undefined ? { variant: e.variant } : {}),
    ...(e.vars !== undefined ? { vars: { ...e.vars } } : {}),
    ...(e.answeredOn !== undefined ? { answeredOn: e.answeredOn } : {}),
  };
}

const lifetimeSchema = z.object({
  gold: bigNumString,
  influence: bigNumString,
  maxInfluence: bigNumString,
  reprobates: z.number().int().nonnegative(),
  acolytes: z.array(acolyteSchema),
  invocations: z.record(z.string(), z.number().int().nonnegative()),
  // Per-invocation active-duration counters for duration-scaled apex effects (Aurevora's ramp,
  // 03 §2.4). Additive-optional (ADR-023): absent in old saves → {} at runtime; omitted when empty.
  invocationDurations: z.record(z.string(), z.number().nonnegative()).optional(),
  maleficia: z.array(z.string()),
  emptioList: z.array(z.string()),
  maleficiaPrices: z.record(z.string(), z.number().int().nonnegative()).optional(),
  // Default Indagatio investment (03 §2.5): the whole-point share (0–100) of the gold held that
  // every Search pours into itself. Additive-optional (ADR-023): absent ≡ 0, omitted when 0 so a
  // fresh game's wire form is unchanged. (The schema-v12 gold stake `indagatioInvestment` was
  // REMOVED in schema v13; `v12-to-v13.ts` refunds it into gold.)
  indagatioInvestPercent: z.number().int().min(0).max(100).optional(),
  // (The ceremony toggles `activeToggles` / `toggleDurations` were REMOVED in schema v15 with
  // Panvitium, ADR-039; `v14-to-v15.ts` drops them.)
  actionQueue: z.array(actionTimerSchema),
  // Player rites set to auto-repeat (02 §3). Additive-optional (ADR-023): absent → [] at runtime;
  // omitted from the wire when empty.
  autoRepeat: z.array(z.string()).optional(),
  // Reprobate-dynamics accrual pools (02 §9). Optional for back-compat with v1 saves predating
  // their existence — when absent, the deserializer defaults each to 0 (ADR-023). New saves
  // round-trip them when non-zero, omit them when 0 to keep wire size minimal for fresh games.
  generationPool: z.number().nonnegative().optional(),
  suicidePool: z.number().nonnegative().optional(),
  murderPool: z.number().nonnegative().optional(),
  // Invocation reprobate-cost accrual pool (Arachne / Morpheus upkeep). Additive-optional (ADR-023):
  // absent → 0 at runtime; omitted from the wire when 0.
  reprobateCostPool: z.number().nonnegative().optional(),
  // The Thesaurus reserve (the Depraedatio account): gold placed with the counting house. Optional;
  // absent ≡ zero, omitted when zero so a fresh game's wire form stays minimal. (The Mercatus
  // `mercatusDepths` field was REMOVED in schema v5; v4 saves are migrated by `v4-to-v5.ts` —
  // divest-value gold credit + drop.)
  hoard: bigNumString.optional(),
  // The account's chosen contracts (one per relationship tier), in choosing order.
  // Additive-optional (ADR-023): absent ≡ none; omitted when empty. (The retired Avaritia tree's
  // ids and the Peculium base `hoardAtDescent` were REMOVED in schema v10; `v9-to-v10.ts` strips
  // them, refunding the burned fees.)
  syngraphae: z.array(z.string()).optional(),
  // Seconds of game time since the account's inception (the first deposit); absent until then.
  accountAge: z.number().nonnegative().optional(),
  // Realised account income since inception (interest + vesting). Absent ≡ zero; omitted when zero.
  accountIncome: bigNumString.optional(),
  // The maleficium held in the private item safe (Custody VIP). Absent ≡ empty.
  safeItem: z.string().optional(),
  // PI's asset-tracing clock (seconds toward the next automatic Indagatio). Absent ≡ 0.
  assetTracingElapsed: z.number().nonnegative().optional(),
  // Single-use maleficia buffs (Maleficia sheet): id -> seconds of buff remaining. Additive-optional
  // (ADR-023): absent -> {} at runtime; omitted from the wire when empty.
  maleficiaBuffs: z.record(z.string(), z.number().nonnegative()).optional(),
  // Incoming-call timed buffs (docs/PANVITIUM-CALLS-IN.md). Additive-optional (ADR-023): absent → []
  // at runtime; omitted from the wire when empty.
  callBuffs: z.array(callBuffSchema).optional(),
  // Impact-feedback inbox (Phase 5.2). Additive-optional (ADR-023): absent → empty inbox at load.
  inbox: z.array(inboxEntrySchema).optional(),
  // Email arm timers (05): email id -> wall-clock ms its delayed trigger first became eligible.
  // Additive-optional (ADR-023): absent → {} at runtime; omitted from the wire when empty.
  emailArmedAt: z.record(z.string(), z.number().int()).optional(),
  // Fausto-arc per-lifetime flags (05): the threat reply was sent (#2/#3 suppressed), and the #4
  // curse is in force. Additive-optional (ADR-023): absent ≡ false; omitted from the wire when false.
  flagFCThreatSent: z.boolean().optional(),
  flagFaustoCurse: z.boolean().optional(),
  // Apex Katabasis-modifier pending flags (03 §2.4): Erinyes zeros the carry-over, Astiwihad (the
  // world-still apex) maxes it. Additive-optional (ADR-023): absent → false at runtime; omitted when
  // false. `apexInvoked` records which apex kind was summoned this lifetime (one-per-lifetime rule).
  pendingErinyes: z.boolean().optional(),
  pendingAstiwihad: z.boolean().optional(),
  apexInvoked: z.string().optional(),
});

/** Zod schema for the serialized gameplay state. */
export const serializedGameStateSchema = z.object({
  souls: bigNumString,
  // Monotonic lifetime-spanning souls-minted tally (05 soul-threshold emails). Additive-optional
  // (ADR-023): absent → defaults to `souls` at load (the best lower bound for a pre-feature save).
  totalSoulsObtained: bigNumString.optional(),
  devotion: recordOf(SINS, bigNumString),
  // Cumulative Eternal-Sin devotion (03 §8). Additive-optional (ADR-023): absent → ZERO at load.
  eternalDevotion: bigNumString.optional(),
  // sigil id -> bound souls. JSON object keys are strings; parsed back to numbers on load.
  sigilBindings: z.record(z.string(), bigNumString),
  lifetime: lifetimeSchema,
  rngState: z.number().int(),
  lastTickAt: z.number().int(),
  // Game-start clock for the runtime score. Additive-optional; old saves default to lastTickAt.
  startedAt: z.number().int().optional(),
  // Real seconds played (ADR-047). Omitted at zero.
  playSeconds: z.number().nonnegative().optional(),
  // The fictional calendar (ADR-044), in civil ms, never a real clock. Required since v16.
  calendar: z.object({ at: z.number().int(), carry: z.number().nonnegative() }),
  // The world's reaction (ADR-045): stage -> the fictional date it was first reached, the live play
  // left before the next background letter, and the Sin a descent in progress left behind.
  // Optional: omitted from the wire while nothing has been recorded.
  world: z
    .object({
      stageAt: z.record(z.string(), z.number().int()).optional(),
      mailGap: z.number().nonnegative().optional(),
      departureSin: z.enum(SINS as readonly [Sin, ...Sin[]]).optional(),
    })
    .optional(),
  // Unlocked achievement ids (03 §7). Additive-optional; old saves default to []. Re-evaluated
  // against current state on the next tick, so absence never loses an already-earned unlock.
  achievements: z.array(z.string()).optional(),
  // Completed-Katabasis counter. Additive-optional; old saves default to 0.
  katabasisCount: z.number().int().nonnegative().optional(),
  // Permanent story flags (05): Father Tom turned against the player, Reuben Marsh resolved.
  // Additive-optional (ADR-023): absent ≡ false; omitted from the wire when false.
  flagFatherMad: z.boolean().optional(),
  flagReubenDead: z.boolean().optional(),
  // One-time Doppelgänger jumpscare seen-flag (presentation bookkeeping). Permanent; carried across
  // lifetimes so the scare never replays. Additive-optional (ADR-023): absent ≡ false.
  flagDoppelgaengerSeen: z.boolean().optional(),
  // Answered incoming-call ids (presentation bookkeeping): an answered once-only call never rings
  // again. Permanent; carried across lifetimes. Additive-optional (ADR-023): absent ≡ empty.
  callsAnswered: z.array(z.string()).optional(),
  // Placed outgoing-call ids (docs/PANVITIUM-CALLS-OUT.md): a one-shot line connects once, and a
  // placed call arms what it sets in motion. Permanent; carried across lifetimes. Additive-optional
  // (ADR-023): absent ≡ empty.
  callsPlaced: z.array(z.string()).optional(),
  // Permanent story flag (05): Father Stahl's ward call answered with Imperium. Additive-optional
  // (ADR-023): absent ≡ false; omitted from the wire when false.
  flagMarenDead: z.boolean().optional(),
  // The fictional date of that night, for its report. Optional: absent ≡ not recorded.
  flagFraying: z.boolean().optional(),
  wardAt: z.number().int().optional(),
  // The once-per-playthrough empty-handed warning has played (presentation bookkeeping). Permanent;
  // carried across lifetimes. Additive-optional (ADR-023): absent ≡ false.
  emptyHandedWarned: z.boolean().optional(),
  // The once-per-playthrough first-descent cinematic has played (presentation bookkeeping).
  // Permanent; carried across lifetimes. Optional: absent ≡ false; omitted from the wire when false.
  // `v13-to-v14` seeds it for every save that had already descended.
  firstDescentSeen: z.boolean().optional(),
  // Permanent ×2-per-stack player-efficiency multiplier from past Erinyes commits (03 §2.4).
  // Additive-optional (ADR-023); old saves default to 0.
  erinyesEfficiencyStacks: z.number().int().nonnegative().optional(),
  // True while mid-descent (menu open, lifetime frozen). Additive-optional; defaults to false.
  inKatabasis: z.boolean().optional(),
  // Desidia (ADR-033): offline-banked torpor, top-level/permanent. Additive-optional (ADR-023):
  // absent → 0 at load; omitted from the wire when 0 so fresh saves keep a minimal form.
  desidia: z.number().nonnegative().optional(),
  // Desidia toggle active-flag (ADR-033). Additive-optional (ADR-023): absent ≡ false; omitted when false.
  desidiaActive: z.boolean().optional(),
});

/** The JSON-safe form of GameState. */
export type SerializedGameState = z.infer<typeof serializedGameStateSchema>;

/** The world's record, each part omitted while it holds nothing. */
function serializeWorld(world: GameState['world']): Pick<SerializedGameState, 'world'> {
  const parts = {
    ...(Object.keys(world.stageAt).length > 0 ? { stageAt: { ...world.stageAt } } : {}),
    ...(world.mailGap > 0 ? { mailGap: world.mailGap } : {}),
    ...(world.departureSin !== undefined ? { departureSin: world.departureSin } : {}),
  };
  return Object.keys(parts).length > 0 ? { world: parts } : {};
}

/** Convert a runtime GameState into its JSON-safe form (BigNum -> string). */
export function serializeGameState(state: GameState): SerializedGameState {
  const devotion = {} as Record<Sin, string>;
  for (const s of SINS) devotion[s] = serializeBigNum(state.devotion[s]);

  const sigilBindings: Record<string, string> = {};
  for (const [id, bound] of Object.entries(state.sigilBindings)) {
    if (bound !== undefined) sigilBindings[id] = serializeBigNum(bound);
  }

  return {
    souls: serializeBigNum(state.souls),
    // Monotonic souls-minted tally (05): omit when zero so fresh saves keep the prior wire form.
    ...(state.totalSoulsObtained.gt(0)
      ? { totalSoulsObtained: serializeBigNum(state.totalSoulsObtained) }
      : {}),
    devotion,
    // Omit eternalDevotion when zero so fresh / pre-Eternal saves keep the prior wire form.
    ...(state.eternalDevotion.gt(0)
      ? { eternalDevotion: serializeBigNum(state.eternalDevotion) }
      : {}),
    sigilBindings,
    lifetime: {
      gold: serializeBigNum(state.lifetime.gold),
      influence: serializeBigNum(state.lifetime.influence),
      maxInfluence: serializeBigNum(state.lifetime.maxInfluence),
      reprobates: state.lifetime.reprobates,
      acolytes: state.lifetime.acolytes.map((a) => ({
        id: a.id,
        assignedAction: a.assignedAction,
        // ADR-023: omit remainingSeconds when null so fresh-game wire matches the pre-acolyte
        // form. When set, include it verbatim so a re-loaded save resumes mid-cycle.
        ...(a.remainingSeconds === null ? {} : { remainingSeconds: a.remainingSeconds }),
      })),
      invocations: { ...state.lifetime.invocations },
      ...(Object.keys(state.lifetime.invocationDurations).length > 0
        ? { invocationDurations: { ...state.lifetime.invocationDurations } }
        : {}),
      maleficia: [...state.lifetime.maleficia],
      emptioList: [...state.lifetime.emptioList],
      ...(Object.keys(state.lifetime.maleficiaPrices).length > 0
        ? { maleficiaPrices: { ...state.lifetime.maleficiaPrices } }
        : {}),
      // Default Indagatio investment: omit when 0 so fresh saves keep a minimal wire form (ADR-023).
      ...(state.lifetime.indagatioInvestPercent > 0
        ? { indagatioInvestPercent: state.lifetime.indagatioInvestPercent }
        : {}),
      actionQueue: state.lifetime.actionQueue.map((t) => ({
        actionId: t.actionId,
        remainingSeconds: t.remainingSeconds,
        ...(t.target === undefined ? {} : { target: t.target }),
        ...(t.paidGold === undefined ? {} : { paidGold: t.paidGold }),
      })),
      // Auto-repeat set: omit when empty (additive-optional per ADR-023).
      ...(state.lifetime.autoRepeat.length > 0
        ? { autoRepeat: [...state.lifetime.autoRepeat] }
        : {}),
      // Only emit pool fields when non-zero (additive-optional per ADR-023): keeps fresh-game
      // saves identical to their pre-pool wire form, and only spends bytes when there's progress.
      ...(state.lifetime.generationPool > 0
        ? { generationPool: state.lifetime.generationPool }
        : {}),
      ...(state.lifetime.suicidePool > 0 ? { suicidePool: state.lifetime.suicidePool } : {}),
      ...(state.lifetime.murderPool > 0 ? { murderPool: state.lifetime.murderPool } : {}),
      ...(state.lifetime.reprobateCostPool > 0
        ? { reprobateCostPool: state.lifetime.reprobateCostPool }
        : {}),
      // Single-use maleficia buffs: omit when empty (additive-optional, ADR-023).
      ...(Object.keys(state.lifetime.maleficiaBuffs).length > 0
        ? { maleficiaBuffs: { ...state.lifetime.maleficiaBuffs } }
        : {}),
      // Incoming-call timed buffs: omit when empty (additive-optional, ADR-023).
      ...(state.lifetime.callBuffs.length > 0
        ? {
            callBuffs: state.lifetime.callBuffs.map((b) => ({
              field: b.field,
              factor: b.factor,
              remainingSeconds: b.remainingSeconds,
              ...(b.sourceId !== undefined ? { sourceId: b.sourceId } : {}),
              ...(b.durationSec !== undefined ? { durationSec: b.durationSec } : {}),
            })),
          }
        : {}),
      ...(state.lifetime.inbox.length > 0
        ? {
            inbox: state.lifetime.inbox.map(copyInboxEntry),
          }
        : {}),
      // Email arm timers (05): omit when empty so fresh games keep a minimal wire form (ADR-023).
      ...(Object.keys(state.lifetime.emailArmedAt).length > 0
        ? { emailArmedAt: { ...state.lifetime.emailArmedAt } }
        : {}),
      // Fausto-arc per-lifetime flags (05): omit when false (additive-optional, ADR-023).
      ...(state.lifetime.flagFCThreatSent === true ? { flagFCThreatSent: true } : {}),
      ...(state.lifetime.flagFaustoCurse === true ? { flagFaustoCurse: true } : {}),
      // Apex Katabasis-modifier flags + the invoked-apex kind: omit when false/absent so fresh /
      // pre-apex saves keep the prior wire form (ADR-023 additive-optional discipline).
      ...(state.lifetime.pendingErinyes === true ? { pendingErinyes: true } : {}),
      ...(state.lifetime.pendingAstiwihad === true ? { pendingAstiwihad: true } : {}),
      ...(state.lifetime.apexInvoked !== undefined
        ? { apexInvoked: state.lifetime.apexInvoked }
        : {}),
      // The reserve / contracts / account clock, income, safe and tracing clock: omit when
      // zero/empty/absent so fresh games keep a minimal wire form (ADR-023).
      ...(state.lifetime.hoard.gt(0) ? { hoard: serializeBigNum(state.lifetime.hoard) } : {}),
      ...(state.lifetime.syngraphae.length > 0
        ? { syngraphae: [...state.lifetime.syngraphae] }
        : {}),
      ...(state.lifetime.accountAge !== undefined ? { accountAge: state.lifetime.accountAge } : {}),
      ...(state.lifetime.accountIncome !== undefined && state.lifetime.accountIncome.gt(0)
        ? { accountIncome: serializeBigNum(state.lifetime.accountIncome) }
        : {}),
      ...(state.lifetime.safeItem !== undefined ? { safeItem: state.lifetime.safeItem } : {}),
      ...(state.lifetime.assetTracingElapsed !== undefined && state.lifetime.assetTracingElapsed > 0
        ? { assetTracingElapsed: state.lifetime.assetTracingElapsed }
        : {}),
    },
    rngState: state.rngState,
    lastTickAt: state.lastTickAt,
    startedAt: state.startedAt,
    ...(state.playSeconds > 0 ? { playSeconds: state.playSeconds } : {}),
    calendar: { at: state.calendar.at, carry: state.calendar.carry },
    ...serializeWorld(state.world),
    // Omit when empty/zero so fresh and pre-achievements saves keep the prior wire form.
    ...(state.achievements.length > 0 ? { achievements: [...state.achievements] } : {}),
    ...(state.katabasisCount > 0 ? { katabasisCount: state.katabasisCount } : {}),
    // Permanent story flags (05): omit when false (additive-optional, ADR-023).
    ...(state.flagFatherMad === true ? { flagFatherMad: true } : {}),
    ...(state.flagReubenDead === true ? { flagReubenDead: true } : {}),
    ...(state.flagDoppelgaengerSeen === true ? { flagDoppelgaengerSeen: true } : {}),
    ...(state.emptyHandedWarned === true ? { emptyHandedWarned: true } : {}),
    ...(state.firstDescentSeen === true ? { firstDescentSeen: true } : {}),
    // Answered calls: omit when empty so fresh and pre-feature saves keep the prior wire form.
    ...(state.callsAnswered && state.callsAnswered.length > 0
      ? { callsAnswered: [...state.callsAnswered] }
      : {}),
    // Placed calls: omit when empty (the minimal wire form), like the answered calls.
    ...(state.callsPlaced && state.callsPlaced.length > 0
      ? { callsPlaced: [...state.callsPlaced] }
      : {}),
    ...(state.flagMarenDead === true ? { flagMarenDead: true } : {}),
    ...(state.flagFraying === true ? { flagFraying: true } : {}),
    ...(state.wardAt !== undefined ? { wardAt: state.wardAt } : {}),
    ...(typeof state.erinyesEfficiencyStacks === 'number' && state.erinyesEfficiencyStacks > 0
      ? { erinyesEfficiencyStacks: state.erinyesEfficiencyStacks }
      : {}),
    ...(state.inKatabasis === true ? { inKatabasis: true } : {}),
    // Desidia (ADR-033): omit when zero/false so fresh and pre-feature saves keep the
    // prior wire form (ADR-023 additive-optional discipline).
    ...(state.desidia > 0 ? { desidia: state.desidia } : {}),
    ...(state.desidiaActive === true ? { desidiaActive: true } : {}),
  };
}

/** Reconstruct a runtime GameState from its JSON-safe form (string -> BigNum). */
export function deserializeGameState(s: SerializedGameState): GameState {
  const devotion = {} as Record<Sin, BigNum>;
  for (const sin of SINS) devotion[sin] = deserializeBigNum(s.devotion[sin]);

  const sigilBindings: Partial<Record<SigilId, BigNum>> = {};
  for (const [id, bound] of Object.entries(s.sigilBindings)) {
    sigilBindings[Number(id)] = deserializeBigNum(bound);
  }

  return {
    souls: deserializeBigNum(s.souls),
    // Monotonic souls-minted tally (05): absent in pre-feature saves → default to the soul pool,
    // the tightest lower bound we have (anything spent is already gone, so this never overcounts).
    totalSoulsObtained: deserializeBigNum(s.totalSoulsObtained ?? s.souls),
    devotion,
    // Additive-optional: absent → ZERO. (Decimal from string; deserializeBigNum handles it.)
    eternalDevotion: s.eternalDevotion
      ? deserializeBigNum(s.eternalDevotion)
      : deserializeBigNum('0'),
    sigilBindings,
    lifetime: {
      gold: deserializeBigNum(s.lifetime.gold),
      influence: deserializeBigNum(s.lifetime.influence),
      maxInfluence: deserializeBigNum(s.lifetime.maxInfluence),
      reprobates: s.lifetime.reprobates,
      acolytes: s.lifetime.acolytes.map((a) => ({
        id: a.id,
        assignedAction: a.assignedAction,
        remainingSeconds: a.remainingSeconds ?? null,
      })),
      invocations: { ...s.lifetime.invocations },
      invocationDurations: { ...(s.lifetime.invocationDurations ?? {}) },
      maleficia: [...s.lifetime.maleficia],
      emptioList: [...s.lifetime.emptioList],
      maleficiaPrices: { ...(s.lifetime.maleficiaPrices ?? {}) },
      // Default Indagatio investment: additive-optional (ADR-023) — absent means 0%.
      indagatioInvestPercent: s.lifetime.indagatioInvestPercent ?? 0,
      actionQueue: s.lifetime.actionQueue.map((t) => ({
        actionId: t.actionId,
        remainingSeconds: t.remainingSeconds,
        ...(t.target === undefined ? {} : { target: t.target }),
        ...(t.paidGold === undefined ? {} : { paidGold: t.paidGold }),
      })),
      // Auto-repeat set is additive-optional (ADR-023): missing in old saves means [] at runtime.
      autoRepeat: [...(s.lifetime.autoRepeat ?? [])],
      // Pool fields are additive-optional (ADR-023): missing in old saves means 0 at runtime.
      generationPool: s.lifetime.generationPool ?? 0,
      suicidePool: s.lifetime.suicidePool ?? 0,
      murderPool: s.lifetime.murderPool ?? 0,
      reprobateCostPool: s.lifetime.reprobateCostPool ?? 0,
      // Single-use maleficia buffs: additive-optional (ADR-023) — absent in old saves means {}.
      maleficiaBuffs: { ...(s.lifetime.maleficiaBuffs ?? {}) },
      // Incoming-call timed buffs: additive-optional (ADR-023) — absent → []. Drop any buff whose
      // `field` isn't a known target (a newer save's field), so it can't feed an unknown modifier.
      callBuffs: (s.lifetime.callBuffs ?? []).flatMap((b) =>
        isCallBuffField(b.field)
          ? [
              {
                field: b.field,
                factor: b.factor,
                remainingSeconds: b.remainingSeconds,
                ...(b.sourceId !== undefined ? { sourceId: b.sourceId } : {}),
                ...(b.durationSec !== undefined ? { durationSec: b.durationSec } : {}),
              },
            ]
          : [],
      ),
      inbox: (s.lifetime.inbox ?? []).map(copyInboxEntry),
      // Email arm timers (05): additive-optional (ADR-023) — absent in old saves means {}.
      emailArmedAt: { ...(s.lifetime.emailArmedAt ?? {}) },
      // Fausto-arc per-lifetime flags: conditional spread keeps them optional under EOPT.
      ...(s.lifetime.flagFCThreatSent === true ? { flagFCThreatSent: true } : {}),
      ...(s.lifetime.flagFaustoCurse === true ? { flagFaustoCurse: true } : {}),
      // Apex Katabasis-modifier flags + invoked-apex kind: conditional spread keeps them optional
      // under exactOptionalPropertyTypes (assigning undefined would type-error).
      ...(s.lifetime.pendingErinyes === true ? { pendingErinyes: true } : {}),
      ...(s.lifetime.pendingAstiwihad === true ? { pendingAstiwihad: true } : {}),
      ...(s.lifetime.apexInvoked !== undefined ? { apexInvoked: s.lifetime.apexInvoked } : {}),
      // The reserve / contracts: absent → zero / none (additive-optional, ADR-023). The account
      // clock, income, safe and tracing clock ride along only when present (conditional spreads
      // keep them optional under exactOptionalPropertyTypes).
      hoard: s.lifetime.hoard ? deserializeBigNum(s.lifetime.hoard) : deserializeBigNum('0'),
      syngraphae: [...(s.lifetime.syngraphae ?? [])],
      ...(s.lifetime.accountAge !== undefined ? { accountAge: s.lifetime.accountAge } : {}),
      ...(s.lifetime.accountIncome
        ? { accountIncome: deserializeBigNum(s.lifetime.accountIncome) }
        : {}),
      ...(s.lifetime.safeItem !== undefined ? { safeItem: s.lifetime.safeItem } : {}),
      ...(s.lifetime.assetTracingElapsed !== undefined
        ? { assetTracingElapsed: s.lifetime.assetTracingElapsed }
        : {}),
    },
    rngState: s.rngState,
    lastTickAt: s.lastTickAt,
    // Old saves predating the runtime score default startedAt to lastTickAt (runtime starts now).
    startedAt: s.startedAt ?? s.lastTickAt,
    playSeconds: s.playSeconds ?? 0,
    calendar: { at: s.calendar.at, carry: s.calendar.carry },
    world: {
      stageAt: { ...(s.world?.stageAt ?? {}) },
      mailGap: s.world?.mailGap ?? 0,
      ...(s.world?.departureSin !== undefined ? { departureSin: s.world.departureSin } : {}),
    },
    // Old saves predating achievements default to none / zero; the next tick re-evaluates.
    achievements: s.achievements ? [...s.achievements] : [],
    katabasisCount: s.katabasisCount ?? 0,
    // Permanent story flags (05): conditional spread keeps them optional under EOPT (absent ≡ false).
    ...(s.flagFatherMad === true ? { flagFatherMad: true } : {}),
    ...(s.flagReubenDead === true ? { flagReubenDead: true } : {}),
    ...(s.flagDoppelgaengerSeen === true ? { flagDoppelgaengerSeen: true } : {}),
    ...(s.emptyHandedWarned === true ? { emptyHandedWarned: true } : {}),
    ...(s.firstDescentSeen === true ? { firstDescentSeen: true } : {}),
    // Answered calls: absent ≡ empty (conditional spread keeps the field optional under EOPT).
    ...(s.callsAnswered && s.callsAnswered.length > 0
      ? { callsAnswered: [...s.callsAnswered] }
      : {}),
    // Placed calls: absent ≡ empty; the Maren flag: absent ≡ false (conditional spreads, EOPT).
    ...(s.callsPlaced && s.callsPlaced.length > 0 ? { callsPlaced: [...s.callsPlaced] } : {}),
    ...(s.flagMarenDead === true ? { flagMarenDead: true } : {}),
    ...(s.flagFraying === true ? { flagFraying: true } : {}),
    ...(s.wardAt !== undefined ? { wardAt: s.wardAt } : {}),
    ...(typeof s.erinyesEfficiencyStacks === 'number' && s.erinyesEfficiencyStacks > 0
      ? { erinyesEfficiencyStacks: s.erinyesEfficiencyStacks }
      : {}),
    // Frozen-descent flag: present only when true (conditional spread keeps it optional). A save
    // written mid-descent reloads frozen and the store re-opens the menu (see gameStore init).
    ...(s.inKatabasis === true ? { inKatabasis: true } : {}),
    // Desidia (ADR-033): absent → 0 / false at load (additive-optional, ADR-023).
    desidia: s.desidia ?? 0,
    ...(s.desidiaActive === true ? { desidiaActive: true } : {}),
  };
}
