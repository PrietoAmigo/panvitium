/**
 * GameState — the complete gameplay state the simulation operates on (02 §9).
 *
 * This is the gameplay core only. The save *envelope* (schemaVersion, saveVersion,
 * lastTickAt-as-wall-clock, deviceId — ADR-010) wraps this and lives in @panvitium/shared.
 *
 * Unbounded values are BigNum (ADR-005). Naturally-bounded integer counts are plain numbers.
 * Derived quantities (Sin *levels* from Devotion totals, Skill *intensities*, max acolytes
 * from influence) are computed on demand, not stored, so they can never drift from their source.
 */
import { type BigNum, bn, ZERO } from './bignum.js';
import { initialCalendar, type CalendarState, type CivilMs } from './calendar.js';
import { type CallBuff } from './callBuffs.js';
import { BASE_MAX_INFLUENCE } from './constants.js';
import { hashSeed, type RngState } from './rng.js';
import type { WorldState } from './world.js';

/** The eight Cardinal Sins, keyed by their Latin name (03 §1). */
export type Sin =
  | 'gula'
  | 'luxuria'
  | 'avaritia'
  | 'tristitia'
  | 'ira'
  | 'acedia'
  | 'vanagloria'
  | 'superbia';

export const SINS: readonly Sin[] = [
  'gula',
  'luxuria',
  'avaritia',
  'tristitia',
  'ira',
  'acedia',
  'vanagloria',
  'superbia',
] as const;

/**
 * Reprobates are a single undifferentiated pool (03 §3). Subtypes and the Vitium conversion
 * mechanic were removed: every reprobate is identical, counted by one integer on the lifetime.
 */

/** Sigils are referenced by their canonical Goetia number, 1..72. */
export type SigilId = number;

/** A pending or running timed action (Opera). Resolves when `remainingSeconds` hits 0. */
export interface ActionTimer {
  /** Identifier of the action being performed (e.g. 'suggestion', 'indagatio'). */
  readonly actionId: string;
  /** Seconds of work left, given the combined efficiency assigned to it. */
  remainingSeconds: number;
  /** Action-specific payload — e.g. the maleficium id targeted by an Emptio purchase. */
  readonly target?: string;
  /**
   * The gold actually deducted at `startAction` (Emptio only): the rolled price after the Amy #58
   * cost reduction. `resolveEmptio` computes its tiered refunds against this, so a refund always
   * matches what was paid even if the reduction changes while the purchase is in flight.
   * Additive-optional on the wire (ADR-023); an in-flight timer from an older save falls back to
   * recomputing the price at resolution time.
   */
  readonly paidGold?: number;
}

/**
 * An acolyte and the action it is currently delegated to (02 §10). When `assignedAction` is null
 * the acolyte is idle. When set, the acolyte runs the action in its own autonomous channel; the
 * tick decrements `remainingSeconds` and, on reaching 0, resolves the action and immediately
 * starts the next cycle (delegation loops until the player un-assigns).
 *
 * `remainingSeconds` is additive-optional on the wire (per ADR-023): a save predating acolyte
 * timers loads with the timer at null, and a freshly-assigned acolyte initialises it from the
 * action's catalog duration divided by the acolyte's efficiency.
 */
export interface Acolyte {
  readonly id: number;
  assignedAction: string | null;
  /** Seconds left in the current cycle; null when idle or between cycles waiting on resources. */
  remainingSeconds: number | null;
}

/** State scoped to a single lifetime — reset (mostly) on Katabasis. */
export interface LifetimeState {
  gold: BigNum;
  influence: BigNum;
  maxInfluence: BigNum;
  /** Living reprobates — a single undifferentiated pool. Plain integer (1 person = 1 soul). */
  reprobates: number;
  acolytes: Acolyte[];
  /** Active invocations as type -> count (most stack; the apex ones are capped at 1). */
  invocations: Record<string, number>;
  /**
   * Seconds each duration-scaled invocation has been active, keyed by invocation id. Used by apex
   * invocations whose effect ramps with how long they have been summoned — Aurevora's exponential
   * gold-drain ↔ rising-efficiency (03 §2.4). Accrued each tick
   * while active, cleared on dispel and on Katabasis. Additive-optional on the wire (ADR-023),
   * empty by default.
   */
  invocationDurations: Record<string, number>;
  /** Equipped maleficia by id; stackable ones may repeat. */
  maleficia: string[];
  /** Maleficia surfaced by Indagatio and available to buy via Emptio. Lost on Katabasis. */
  emptioList: string[];
  /**
   * Rolled Emptio price (gold) per surfaced maleficium id (Maleficia sheet: `Randint(band)` per
   * rarity, rolled at discovery so the price is fixed before purchase). Additive-optional (ADR-023);
   * Emptio falls back to the catalog `cost` for any id without a rolled price.
   */
  maleficiaPrices: Record<string, number>;
  /**
   * The default Indagatio investment (03 §2.5), in whole percentage points (0–100): the share of
   * the gold held that every Cast pours into the Search. Invest raises it by 2 points, Divest lowers
   * it by 1; no gold moves until a Search is cast, when `startAction` spends
   * `indagatioInvestmentGold` (this share of the gold then held) and bakes its logarithmic
   * efficiency bonus (`indagatioInvestmentEfficiencyMul`, folded into `indagatioEfficiencyMul`) into
   * that search's duration. The percentage stands for later Casts. Always defined at runtime
   * (default 0); additive-optional on the wire (ADR-023), omitted when 0. Reset with the lifetime at
   * Katabasis. (It replaced the schema-v12 gold stake `indagatioInvestment`; `v12-to-v13` refunds
   * any stake into gold.)
   */
  indagatioInvestPercent: number;
  /** In-flight timed actions. */
  actionQueue: ActionTimer[];
  /**
   * Player-driven actions the player has set to AUTO-REPEAT (02 §3: the "toggle" variant a one-shot
   * rite gains once its Sin reaches the sheet's toggle level). While an id is here the tick keeps a
   * cycle of it running in the player's own slot — re-queuing it on completion and retrying after a
   * stall — until the player toggles it off (or it can no longer be afforded). Because only one
   * player-driven rite occupies the slot at a time (02 §3), at most one non-Indagatio id is active
   * here. Reset on Katabasis with the rest of the lifetime. Additive-optional on the wire (ADR-023);
   * empty by default — old saves load with nothing auto-repeating.
   *
   * The auto-repeating player slot re-queues at most one cycle per tick, so it advances one cycle at
   * a time. Looping through many cycles within a single tick is what acolyte delegation is for;
   * the player's own slot does not. (The game freezes offline (ADR-032),
   * so none of this advances while away.)
   */
  autoRepeat: string[];
  /**
   * The Thesaurus reserve (the Depraedatio account): gold placed with the counting house. Pays
   * interest into liquid gold at the Fenus rate; its balance sets the relationship tier; a manual
   * withdrawal forfeits the surrender charge; Katabasis (the account close) liquidates it in full.
   * BigNum; additive-optional on the wire (ADR-023, absent means zero). Reset with the lifetime.
   */
  hoard: BigNum;
  /**
   * The account's chosen contracts (Syngraphae), one per relationship tier, in choosing order.
   * Additive-optional on the wire (ADR-023, absent means none). The terms lapse at the account close:
   * reset with the lifetime at commit.
   */
  syngraphae: string[];
  /**
   * Seconds of game time since the account's inception (the first deposit this lifetime); absent
   * until then. Advances by the tick's `simDelta`, so Desidia speeds it and a freeze holds it. Read
   * by Long-term investing. Additive-optional (ADR-023); cleared with the lifetime reset.
   */
  accountAge?: number;
  /**
   * The account's realised income since inception: every gold coin of interest it has earned
   * (after all multipliers, the Compounding reinvest included) plus the Vesting payouts. BigNum;
   * additive-optional (ADR-023, absent means zero); cleared with the lifetime reset.
   */
  accountIncome?: BigNum;
  /**
   * The maleficium id held in the private item safe (Custody VIP): it passes the next Katabasis for
   * certain. Honoured only if the safe is open at the descent and the item is still owned.
   * Additive-optional (ADR-023); cleared with the lifetime reset.
   */
  safeItem?: string;
  /**
   * PI's asset-tracing clock: seconds of game time accrued toward the next automatic Indagatio
   * (every 150 s once the contract is chosen). Additive-optional (ADR-023, absent means 0);
   * cleared with the lifetime reset.
   */
  assetTracingElapsed?: number;
  /**
   * Reprobate-dynamics accrual pools (02 §9). Each tick the per-second rate × deltaSeconds is
   * added to the matching pool; while the pool ≥ 1 it is decremented and an integer event applied
   * (a birth / suicide / murder). Pools persist across ticks and save/load so fractional progress
   * is never lost. Always defined at runtime (default 0); on the wire they are additive-optional
   * fields per ADR-023 — old saves load with the pools at 0.
   */
  generationPool: number;
  suicidePool: number;
  murderPool: number;
  /**
   * Fractional accrual pool for invocation reprobate UPKEEP (Arachne's flat drain, Morpheus's
   * %-of-pool drain). Each tick the per-second reprobate cost × delta is added here; whole units
   * drain living reprobates WITHOUT minting souls (upkeep is a pure cost, not a death — the
   * 1-person-1-soul invariant only covers murder/suicide). Persists so sub-1 progress is never
   * lost (ADR-004). Always defined at runtime (default 0); additive-optional on the wire (ADR-023).
   */
  reprobateCostPool: number;
  /**
   * Active single-use maleficia buffs: maleficium id -> seconds of buff remaining (Maleficia sheet).
   * Refilled by activating a consumable (Hand of Glory, Black Salt Pouch, Defixio, Crossroads Dirt),
   * each a one-hour multiplier on one modifier field (see `MALEFICIA_BUFFS`); decays in real time each
   * tick and drops the id at 0. Always defined at runtime (default {}); reset on Katabasis with the
   * lifetime. Additive-optional on the wire (ADR-023); absent/empty round-trips identically.
   */
  maleficiaBuffs: Record<string, number>;
  /**
   * Active incoming-call ("calls-in") timed buffs (docs/PANVITIUM-CALLS-IN.md): each a multiplier on
   * one modifier field, decaying to expiry. Appended by `applyCallEffects` when the player takes a
   * buff option; decayed each tick by `advanceCallBuffs` (Hand of Glory convention) and folded into
   * the modifier bundle by `callBuffMultipliers`. Always defined at runtime (default []); reset on
   * Katabasis with the lifetime. Additive-optional on the wire (ADR-023); absent/empty round-trips
   * identically to a pre-feature save.
   */
  callBuffs: CallBuff[];
  /**
   * Apex-invocation pending Katabasis modifiers (03 §2.4). Set the moment Erinyes/Astiwihad is
   * summoned; consumed by `commitKatabasis` to override the carry-over rolls (Erinyes zeroes the
   * gold + maleficia fractions and stacks a permanent player-efficiency double; Astiwihad maxes both
   * and preserves the Emptio list). All additive-optional on the wire; absent / false round-trips
   * identically to a pre-feature save (ADR-023).
   */
  pendingErinyes?: boolean;
  pendingAstiwihad?: boolean;
  /**
   * The apex invocation kind invoked this lifetime, if any (the id — e.g. 'midas'). Only ONE kind of
   * apex may be invoked per lifetime (the interval between Katabases): once set, `invoke` refuses any
   * apex whose id differs from this one, though re-summoning the same kind (subject to its cap) stays
   * allowed. Reset with the lifetime at Katabasis. Additive-optional on the wire (ADR-023); absent ≡
   * no apex invoked yet.
   */
  apexInvoked?: string;
  /**
   * The impact-feedback inbox (Phase 5.2): emails delivered as the in-world consequences of the
   * player's actions accrue here, newest appended last. Each entry records which catalog email was
   * delivered, when, and when it was read (null = unread). Mail history is permanent — the inbox
   * persists across Katabasis (it is never wiped), so `deliverEmails`' per-id dedup also holds across
   * lifetimes and a once-earned beat never replays on a later return. Always defined at runtime
   * (default []); additive-optional on the wire per ADR-023 — pre-inbox saves load with an empty inbox.
   */
  inbox: ReceivedEmail[];
  /**
   * Arm timestamps (wall-clock ms) for the timed/random impact-feedback emails (05 §triggers):
   * the moment each delayed email's precondition FIRST held. A timed email fires `delaySeconds`
   * after its arm; a random newsletter fires after a deterministic offset past it. Keyed by email id;
   * an absent key means "not yet eligible". Persists across Katabasis with the inbox, so a mid-arming
   * email keeps its schedule. Always defined at runtime ({}); additive-optional on the wire (ADR-023).
   */
  emailArmedAt: Record<string, number>;
  /**
   * True once the player has sent the threat reply to Fausto Cescru #1 (05, the adversary). Closes
   * the "friendly" branch — Fausto #2/#3 never fire — and routes the arc straight to #4/#5. Persists
   * across Katabasis with the inbox it gates (Fausto #1 stays delivered, so the branch stays closed).
   * Additive-optional (ADR-023); absent ≡ the friendly branch is still open.
   */
  flagFCThreatSent?: boolean;
  /**
   * True while Fausto Cescru #4's curse is in force (05): set on its delivery, cleared by deleting
   * that email. While true, reprobate generation, influence gain and gold gain are each ×0.33
   * (folded in by `computeModifiers`). Travels with the letter that carries it — the inbox persists
   * across Katabasis, so the curse holds until the email is deleted ("as long as these words remain").
   * Additive-optional (ADR-023); absent ≡ no curse.
   */
  flagFaustoCurse?: boolean;
}

/** One delivered email in the player's inbox (Phase 5.2). Content (sender/subject/body) is keyed by
 * `id` in the strings catalog; this record is just the delivery + read bookkeeping. */
export interface ReceivedEmail {
  id: string;
  /** Wall-clock ms when the email was delivered (the tick's lastTickAt). */
  receivedAt: number;
  /** Wall-clock ms when first opened, or null while unread. */
  readAt: number | null;
  /**
   * The date in the game's world the email was sent (ADR-044), fixed at delivery. The only date the
   * inbox shows; `receivedAt` stays the technical stamp that timers and ordering guards read.
   */
  sentAt: CivilMs;
  /**
   * True when `sentAt` was estimated by the v15 to v16 migration, for mail older than the calendar.
   * Shown to the month only. Absent ≡ the date is exact.
   */
  sentApprox?: boolean;
  /**
   * Which copy of the email was sent, a key into its catalog entry, chosen at delivery and never
   * again. Absent ≡ the email has a single copy.
   */
  variant?: string;
  /** The numbers that copy quotes (dates in civil ms, years), frozen at delivery. */
  vars?: Readonly<Record<string, number>>;
  /**
   * Index of the reply the player chose (into the catalog email's `replies`), or null/absent if the
   * message is unanswered. Persisted so a reply (and its eventual effect) sticks across reloads.
   * Additive-optional on the wire (ADR-023): pre-reply saves load with every email unanswered.
   */
  answeredReply?: number | null;
  /** The date in the game's world the reply was sent. Absent on mail answered before the calendar. */
  answeredOn?: CivilMs;
  /**
   * True once the player deletes the email. A *flag*, not a removal: `deliverEmails` dedups by inbox
   * id, so dropping the entry would free the id to re-trigger. Deleted mail is hidden in the client
   * and skipped by `unreadCount`. Additive-optional (ADR-023): absent → not deleted.
   */
  deleted?: boolean;
}

/** The complete gameplay state. */
export interface GameState {
  /** Unspent soul pool — the meta-currency carried across lifetimes. */
  souls: BigNum;
  /**
   * Monotonic, never-decreasing running total of every soul ever MINTED across the whole game
   * (spans lifetimes) — bumped wherever souls are minted (`mintSouls`), never
   * decremented by spending. Drives the parish / adversary soul-threshold emails (05). Permanent.
   * Additive-optional on the wire (ADR-023); old saves default it to the current `souls`.
   */
  totalSoulsObtained: BigNum;
  /** Total Devotion (souls offered, permanent) per Sin. Sin levels are derived from this. */
  devotion: Record<Sin, BigNum>;
  /**
   * Cumulative souls offered to the Eternal Sin (03 §8). Offerable only once every Cardinal Sin
   * is at MAX_SIN_LEVEL; reaching ETERNAL_SIN_THRESHOLD reveals Semet. Permanent, carried across
   * lifetimes. Additive-optional on the wire (ADR-023); ZERO by default.
   */
  eternalDevotion: BigNum;
  /** Souls currently bound to each sigil (recoverable). Absent key == unbound. */
  sigilBindings: Partial<Record<SigilId, BigNum>>;
  /** Current lifetime. */
  lifetime: LifetimeState;
  /** Serializable RNG state (ADR-011). */
  rngState: RngState;
  /** Logical clock in ms since epoch; advanced by `tick`, reconciled with wall-clock on load. */
  lastTickAt: number;
  /**
   * Logical clock at which this game was first created (03 §8). `lastTickAt - startedAt` is the
   * total game runtime — the score shown on the Eternal Sin reveal. Never changes after creation.
   * Additive-optional on the wire; old saves default it to their `lastTickAt` (runtime starts now).
   */
  startedAt: number;
  /**
   * Real seconds played, descents included and offline excluded. Permanent; gates the Almanac's first
   * numbers (ADR-047). Additive-optional on the wire; absent ≡ 0.
   */
  playSeconds: number;
  /**
   * The fictional calendar (ADR-044): the date in the game's world. Moved by the tick's surface time
   * and by the commit of a descent, and by nothing else; read by the inbox and by story gates, never
   * by the economy. Permanent: outside `lifetime`, so no reset touches it.
   */
  calendar: CalendarState;
  /** The world's reaction so far (ADR-045): when each stage was reached, and the mail spacing. */
  world: WorldState;
  /**
   * Ids of achievements unlocked so far (03 §7). Permanent, carried across lifetimes; an unlock is
   * one-way. Additive-optional on the wire (ADR-023); old saves default to an empty list and
   * re-evaluate against current state on the next tick.
   */
  achievements: string[];
  /**
   * Number of Katabases completed. Permanent. Used by the "First Descent" achievement and as light
   * telemetry. Additive-optional; defaults to 0.
   */
  katabasisCount: number;
  /**
   * Set true once the player sends Father Tom Brennan #2's cruel reply (05, the Church). Reroutes
   * the Church/adversary arc: it gates the Bishop Crane / Father Stahl branches and the late
   * Fausto #5 / Parish #3 beats. Permanent (a game-long story flag), carried across lifetimes.
   * Additive-optional on the wire (ADR-023); absent ≡ false.
   */
  flagFatherMad?: boolean;
  /**
   * Set true once the player agrees to "meet and explain" to Reuben Marsh (05, the madman) — a reply
   * that ends the mason (no soul: he dies uncorrupted). Stops the later Reuben letters and feeds the Fausto #5 gate. Permanent
   * (a game-long story flag), carried across lifetimes. Additive-optional (ADR-023); absent ≡ false.
   */
  flagReubenDead?: boolean;
  /**
   * Number of Katabases on which Erinyes was pending — each one stacks a ×2 player-efficiency
   * multiplier folded in by `computeModifiers`. Permanent, carried across lifetimes; only ever
   * increments. Additive-optional on the wire (ADR-023), defaults to 0.
   */
  erinyesEfficiencyStacks?: number;
  /**
   * Set true once the Doppelgänger jumpscare has fired (the one-time scare that replaces the player's
   * next interaction the first time a Doppelgänger is bound and the player enters the Studio). Purely
   * presentational bookkeeping owned by the web app: it gates the scare to a single occurrence ever.
   * Permanent (carried across lifetimes — a once-seen scare never replays), additive-optional on the
   * wire (ADR-023); absent ≡ false.
   */
  flagDoppelgaengerSeen?: boolean;
  /**
   * Ids of the incoming calls the player has answered (picked up), deduped, in answer order. The
   * once-only calls (lore + easter eggs, docs/PANVITIUM-CALLS-IN.md "Once-only") are drawn only while
   * absent from this list, so an answered one never rings again: not after a reload, not on another
   * device, not in a later lifetime. Presentation bookkeeping owned by the web app, recorded through
   * `markCallAnswered`. Permanent (carried across Katabasis), additive-optional on the wire (ADR-023);
   * absent ≡ empty.
   */
  callsAnswered?: string[];
  /**
   * Ids of the outgoing calls the player has placed from the Studio phone (a dialled number that
   * connected, docs/PANVITIUM-CALLS-OUT.md), deduped, in the order placed. A one-shot line connects
   * once: dialled again after it is recorded here, nobody answers. It is also the trigger record for
   * what a call sets in motion (placing `the-rectory` arms Father Greaves's letter). Recorded through
   * `placeCall`. Permanent (carried across Katabasis), additive-optional on the wire (ADR-023);
   * absent ≡ empty.
   */
  callsPlaced?: string[];
  /**
   * Set true once the player answers Father Emil Stahl's call (`the-ward`) with Imperium, reminding
   * him of Clare Ashby and commanding him, beside Maren Holt in the hospital ward. Delivers the local
   * news of the murder-suicide and its achievement. Permanent (a game-long story flag), carried
   * across lifetimes. Additive-optional on the wire (ADR-023); absent ≡ false.
   */
  flagMarenDead?: boolean;
  /**
   * Set true when Father Stahl's second letter arrives (05, ADR-047): the debuff Fraying, in force until
   * `flagMarenDead` (the night he dies too). Read it through `frayingActive`. Permanent, carried across
   * lifetimes. Additive-optional on the wire (ADR-023); absent ≡ false.
   */
  flagFraying?: boolean;
  /**
   * The date in the game's world of the night on the ward, set with `flagMarenDead`. The local report
   * quotes it, so a descent straight after cannot move the event. Permanent; absent ≡ it has not
   * happened (or happened in a save older than the calendar, whose report had already arrived).
   */
  wardAt?: CivilMs;
  /**
   * Set true once the empty-handed warning has played: when the player commits the playthrough's
   * first Katabasis holding no souls, the descent is stopped and "I should not descend
   * empty-handed." shows instead (Claude Design "Empty-Handed Warning" handoff). Once set, the next
   * commit descends as usual, souls or not. Presentation bookkeeping owned by the web app, recorded
   * through `markEmptyHandedWarned`. Permanent (carried across Katabasis: once per playthrough, not
   * per lifetime), additive-optional on the wire (ADR-023); absent ≡ false.
   */
  emptyHandedWarned?: boolean;
  /**
   * Set true once the first-descent cinematic has played (Claude Design "First Katabasis"
   * handoff): the playthrough's first commit that truly descends shows the soul leaving the body
   * before the Abyss transit. A commit the empty-handed warning stops does not descend, so it does
   * not set this. Presentation bookkeeping owned by the web app, recorded at the commit through
   * `markFirstDescentSeen`. Permanent (carried across Katabasis: once per playthrough, not per
   * lifetime), and absent ≡ false; schema v14 seeds it for every save that had already descended,
   * so a veteran never sees the cinematic.
   */
  firstDescentSeen?: boolean;
  /**
   * True while the player is mid-descent — the Katabasis menu is open and allocation is underway
   * (02 §6). The lifetime is frozen: `tick` runs no simulation when this is set, so nothing accrues
   * (a reload mid-descent resumes the menu rather than fast-forwarding a torn-down lifetime). Set by
   * `enterKatabasis`, cleared by `commitKatabasis`. Additive-optional; defaults to false (ADR-023).
   */
  inKatabasis?: boolean;
  /**
   * Desidia (ADR-033): the torpor banked while the world was frozen offline. Gained on resume at
   * DESIDIA_PER_SECOND × seconds away, clamped to `desidiaMax(state)` (base 120, doubled per
   * Acedia tier). Spent by the Desidia toggle to accelerate the live tick. Top-level and PERMANENT:
   * offline time is a real-world quantity, so it carries across Katabasis like Devotion. A bounded
   * count, so a plain `number` (ADR-005). Additive-optional on the wire (ADR-023); defaults to 0.
   */
  desidia: number;
  /**
   * True while the Desidia toggle is active (ADR-033): the live tick runs the sim faster (base
   * 1.333×, lifted by Acedia's Procrastination) and drains desidia each second (base 1/s, reduced
   * by Lemure). Auto-deactivates the tick it can no longer pay. Cleared on Katabasis (a torn-down
   * lifetime cannot be accelerated). Additive-optional on the wire (ADR-023); absent ≡ false.
   */
  desidiaActive?: boolean;
}

function zeroDevotion(): Record<Sin, BigNum> {
  const out = {} as Record<Sin, BigNum>;
  for (const s of SINS) out[s] = ZERO;
  return out;
}

/**
 * Create a fresh starting state for a brand-new game.
 *
 * `seed` keys the RNG (ADR-011). `now` is the starting logical clock (defaults to wall-clock).
 * Starting resource amounts are placeholders pending the economy constants; treat as tuning inputs.
 */
export function createInitialState(seed: string, now: number = Date.now()): GameState {
  return {
    souls: ZERO,
    totalSoulsObtained: ZERO,
    devotion: zeroDevotion(),
    eternalDevotion: ZERO,
    sigilBindings: {},
    lifetime: {
      gold: ZERO,
      influence: ZERO,
      maxInfluence: bn(BASE_MAX_INFLUENCE),
      reprobates: 0,
      acolytes: [],
      invocations: {},
      invocationDurations: {},
      maleficia: [],
      emptioList: [],
      maleficiaPrices: {},
      indagatioInvestPercent: 0,
      actionQueue: [],
      autoRepeat: [],
      hoard: ZERO,
      syngraphae: [],
      generationPool: 0,
      suicidePool: 0,
      murderPool: 0,
      reprobateCostPool: 0,
      maleficiaBuffs: {},
      callBuffs: [],
      inbox: [],
      emailArmedAt: {},
    },
    rngState: hashSeed(seed),
    lastTickAt: now,
    startedAt: now,
    playSeconds: 0,
    calendar: initialCalendar(),
    world: { stageAt: {}, mailGap: 0 },
    achievements: [],
    katabasisCount: 0,
    desidia: 0,
  };
}

/** Total living reprobates (the single pool). */
export function totalReprobates(state: GameState): number {
  return state.lifetime.reprobates;
}
