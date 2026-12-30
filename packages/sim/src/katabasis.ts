/**
 * Katabasis — the prestige loop (01, 02 §6). On Katabasis the player allocates the unspent soul
 * pool along two axes that are deliberately in tension:
 *   - Devotion offering (permanent, irreversible): raises a Sin's total → Sin levels/skills.
 *   - Sigil binding (recoverable): souls bound to a sigil grant a passive effect. Bindings PERSIST
 *     across descents; souls return to the pool only when the player unbinds a seal (or "unbind
 *     all") — `unbindAllSigils`/`bindSigil` are the manual levers (02 §5).
 * Whatever is left over carries into the next lifetime. Committing resets the lifetime, keeping a
 * fraction of gold / unconverted reprobates / maleficia per the carry-over rolls.
 *
 * This module is the pure core; the menu UI and store orchestrate it. All randomness comes from the injected save RNG (ADR-011).
 */
import {
  add,
  clamp,
  eq,
  floor,
  gte,
  isZero,
  min,
  mul,
  sub,
  ZERO,
  bn,
  type BigNum,
} from './bignum.js';
import { liquidateThesaurus } from './faeneratio.js';
import { privateSafeOpen, safeItem } from './syngraphae.js';
import { sigilKatabasisBonus, sigilStrengthMul } from './sigils.js';
import {
  BASE_MAX_INFLUENCE,
  BASE_REMAINING_GOLD,
  BASE_REMAINING_MALEFICIA,
  BASE_REMAINING_REPROBATE,
  MAX_SIN_LEVEL,
  REMAINING_GOLD_PER_AVARITIA_LEVEL,
  REMAINING_MALEFICIA_PER_SUPERBIA_LEVEL,
  REMAINING_REPROBATE_PER_TRISTITIA_LEVEL,
} from './constants.js';
import { autoRecruitAcolytes } from './acolytes.js';
import { deliverAbsenceMail } from './bulletins.js';
import { calendarAfterDescent } from './calendar.js';
import { devotionForLevel, sinLevel } from './progression.js';
import { makeRng } from './rng.js';
import { prominentSin } from './world.js';
import { type GameState, type LifetimeState, type Sin, type SigilId } from './state.js';

const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);

// ── Carry-over fractions (02 §6) ─────────────────────────────────────────────
// Base (Globals) + the offering Sin's per-level effect (Sins & Devotion). The `sigilBonus`
// parameter is the hook for sigil contributions, folded in once the modifier engine exists.

export function remainingGoldFraction(state: GameState, sigilBonus = 0): number {
  return clamp01(
    BASE_REMAINING_GOLD +
      REMAINING_GOLD_PER_AVARITIA_LEVEL * sinLevel(state.devotion.avaritia) +
      sigilBonus,
  );
}

export function remainingReprobateFraction(state: GameState, sigilBonus = 0): number {
  return clamp01(
    BASE_REMAINING_REPROBATE +
      REMAINING_REPROBATE_PER_TRISTITIA_LEVEL * sinLevel(state.devotion.tristitia) +
      sigilBonus,
  );
}

export function remainingMaleficiaChance(state: GameState, sigilBonus = 0): number {
  return clamp01(
    BASE_REMAINING_MALEFICIA +
      REMAINING_MALEFICIA_PER_SUPERBIA_LEVEL * sinLevel(state.devotion.superbia) +
      sigilBonus,
  );
}

// ── Soul-pool allocation in the Katabasis menu ───────────────────────────────

/** Total souls currently bound across all sigils. */
export function totalBound(state: GameState): BigNum {
  let sum = ZERO;
  for (const value of Object.values(state.sigilBindings)) {
    if (value) sum = add(sum, value);
  }
  return sum;
}

/** Return every bound soul to the unspent pool and clear bindings (02 §5: recoverable). */
export function unbindAllSigils(state: GameState): GameState {
  if (Object.keys(state.sigilBindings).length === 0) return state;
  return { ...state, souls: add(state.souls, totalBound(state)), sigilBindings: {} };
}

/**
 * Offer souls to a Prince — permanent, irreversible (02 §6). Moves up to the available unspent
 * pool from `souls` into `devotion[sin]`. The amount is floored (souls are natural numbers) and
 * clamped to what's available, and to what the Prince still needs: he takes exactly enough to be
 * mastered (MAX_SIN_LEVEL) and nothing after, so the rest stays in the pool.
 */
export function offerDevotion(state: GameState, sin: Sin, amount: BigNum | number): GameState {
  const mastery = devotionForLevel(MAX_SIN_LEVEL);
  const paid = floor(state.devotion[sin]);
  if (gte(paid, mastery)) return state;
  // Both are below 2^53, so the difference is taken as plain integers, free of bignum drift.
  const room = mastery.toNumber() - paid.toNumber();
  const give = clamp(floor(amount), ZERO, min(floor(state.souls), room));
  if (isZero(give)) return state;
  // The mastering offering lands on the threshold itself: a drifted sum could floor one soul short.
  const total = eq(give, room) ? mastery : add(state.devotion[sin], give);
  return {
    ...state,
    souls: sub(state.souls, give),
    devotion: { ...state.devotion, [sin]: total },
  };
}

/**
 * Bind a sigil to exactly `targetAmount` souls (recoverable). The sigil's currently-bound souls
 * count as available, so this re-binds rather than stacks: the delta moves to/from the unspent
 * pool. Floored and clamped to (current binding + unspent pool). Binding 0 clears the sigil.
 */
export function bindSigil(
  state: GameState,
  sigilId: SigilId,
  targetAmount: BigNum | number,
): GameState {
  const current = state.sigilBindings[sigilId] ?? ZERO;
  const available = add(state.souls, current);
  const target = clamp(floor(targetAmount), ZERO, floor(available));
  const sigilBindings = { ...state.sigilBindings };
  if (isZero(target)) delete sigilBindings[sigilId];
  else sigilBindings[sigilId] = target;
  return { ...state, souls: sub(available, target), sigilBindings };
}

// ── The empty-handed warning (presentation bookkeeping) ─────────────────────

/**
 * Whether committing the descent now should instead play the empty-handed warning: this would be
 * the playthrough's first Katabasis, the soul pool the player would offer to the Princes is empty
 * (floored, ADR-005), and the warning has not yet played. Once a descent has been made, a soulless
 * commit simply descends. The warning itself is orchestrated by the web app.
 */
export function emptyHandedWarningDue(state: GameState): boolean {
  return (
    state.katabasisCount === 0 && state.emptyHandedWarned !== true && isZero(floor(state.souls))
  );
}

/**
 * Record that the empty-handed warning has played. Pure: returns a new state with
 * `emptyHandedWarned` set, leaving the input untouched. Idempotent; once set the warning never
 * plays again, and the flag rides through every Katabasis (it is top-level).
 */
export function markEmptyHandedWarned(state: GameState): GameState {
  if (state.emptyHandedWarned === true) return state;
  return { ...state, emptyHandedWarned: true };
}

// ── The first-descent cinematic (presentation bookkeeping) ───────────────────

/**
 * Whether committing the descent now should first play the first-descent cinematic: the
 * playthrough has never seen it. The empty-handed warning is checked before this (a commit it stops
 * does not descend, so it never reaches here). The cinematic itself is orchestrated by the web app.
 */
export function firstDescentDue(state: GameState): boolean {
  return state.firstDescentSeen !== true;
}

/**
 * Record that the first-descent cinematic has played. Pure: returns a new state with
 * `firstDescentSeen` set, leaving the input untouched. Idempotent; once set the cinematic never
 * plays again, and the flag rides through every Katabasis (it is top-level).
 */
export function markFirstDescentSeen(state: GameState): GameState {
  if (state.firstDescentSeen === true) return state;
  return { ...state, firstDescentSeen: true };
}

// ── Enter (teardown on descent) ──────────────────────────────────────────────

/**
 * Begin the descent (02 §6): the moment the player commits to Katabasis, the lifetime's *productive*
 * systems are torn down — NOT later when they rise. The Depraedatio account closes: the reserve
 * liquidates in full into gold with no surrender charge (so the estate rides the later carry-over
 * roll), and the private item safe is judged here (a safe that is not open at the descent keeps
 * nothing). The action queue clears, invocations are dispelled, and acolytes drop their
 * assignments. What the commit will roll
 * for carry-over (gold, reprobates, maleficia) is left intact and frozen; the store suspends
 * ticking while the menu is open, so nothing accrues during allocation. `commitKatabasis` finishes
 * the descent (the carry-over rolls + lifetime reset) when the player confirms.
 */
export function enterKatabasis(state: GameState): GameState {
  // The private item safe (Custody VIP) is judged at the descent: the designation survives into the
  // frozen menu only if the safe is open (Custody VIP chosen) and the item is still owned; otherwise
  // it is dropped and the commit keeps nothing.
  const safeHeld = privateSafeOpen(state) ? safeItem(state) : undefined;
  // Reserve liquidation (the account close): the reserve pays out in full, BEFORE the
  // remaining-gold roll at commit, so Avaritia levels judge the whole estate, preserving the
  // carry-over interplay the Mercatus auto-divest had (the reserve is real capital subject to the
  // same loss as cash on hand at descent).
  const liquidated = liquidateThesaurus(state);
  const acolytes = liquidated.lifetime.acolytes.map((a) => ({
    ...a,
    assignedAction: null,
    remainingSeconds: null,
  }));
  const { safeItem: _safe, ...rest } = liquidated.lifetime;
  // The news of the absence is judged on the world as it was left, before anything is offered.
  const departureSin = state.inKatabasis === true ? state.world.departureSin : prominentSin(state);
  return {
    ...liquidated,
    ...(departureSin != null ? { world: { ...liquidated.world, departureSin } } : {}),
    inKatabasis: true, // freeze the lifetime in `tick` until commit
    desidiaActive: false, // a torn-down lifetime cannot be accelerated (ADR-033); desidia persists
    lifetime: {
      ...rest,
      ...(safeHeld !== undefined ? { safeItem: safeHeld } : {}),
      actionQueue: [], // uncompleted player actions fizzle
      autoRepeat: [], // auto-repeating rites stop with the slot
      invocations: {}, // all invocations dispelled (02 §7)
      invocationDurations: {}, // …and any apex duration counters (Aurevora) clear
      acolytes, // followers drop their tasks (the list itself clears at commit)
      // The chosen contracts stay listed through the frozen menu; the terms lapse with the
      // lifetime reset at commit.
    },
  };
}

// ── Commit ───────────────────────────────────────────────────────────────────

/** What the player comes back with: the commit's report of what carried over (02 §6). */
export interface KatabasisRecap {
  readonly goldKept: BigNum;
  readonly reprobatesKept: number;
  readonly maleficiaKept: string[];
  readonly maleficiaLost: string[];
  readonly soulsCarried: BigNum;
}

/**
 * Commit the Katabasis: reset the lifetime, keeping a fraction of gold and reprobates
 * and rolling each maleficium against its remaining chance. Souls (the leftover pool), Devotion,
 * and current sigil bindings carry through untouched. Invocations are dispelled, the reserve /
 * contracts / Emptio cleared, influence reset to 0. A maleficium in the private item safe (judged
 * at `enterKatabasis`) is kept for certain. Returns the resumed state and the recap of what was
 * kept.
 *
 * Call AFTER the player has finished allocating (offer/bind). `now` defaults to the current clock.
 */
export function commitKatabasis(
  state: GameState,
  now: number = state.lastTickAt,
): { state: GameState; recap: KatabasisRecap } {
  const rng = makeRng(state.rngState);

  // Apex Katabasis overrides (03 §2.4). Only one apex kind may be invoked per lifetime, so at most
  // one of these flags is set; the `!pendingErinyes` guard is a defensive commit-side mutex. Erinyes
  // zeros gold + maleficia and stacks a permanent ×2 player-efficiency multiplier; Astiwihad (the
  // world-still apex, formerly Morpheus) maxes both carry-over rolls and preserves the Emptio list.
  const pendingErinyes = state.lifetime.pendingErinyes === true;
  const pendingAstiwihad = !pendingErinyes && state.lifetime.pendingAstiwihad === true;

  // Reserve liquidation (the account close): the reserve pays out in full BEFORE the carry-over
  // roll, so the estate participates in the remaining-gold % and not at face value.
  // `enterKatabasis` already liquidated; this defensive repeat is a no-op on an empty reserve.
  state = liquidateThesaurus(state);
  const goldAtDescent = state.lifetime.gold;

  // Remaining gold: a fraction of the gold held at this Katabasis (02 §6), inclusive of the
  // reserve liquidation folded in above. Purson #20 lifts the fraction; Erinyes/Astiwihad override it
  // outright. The shared sigil-strength multiplier (the sigil-effect relics, Gaap #33, Semet #32)
  // scales every carry-over seal, like every other sigil channel (ADR-036).
  const sigilEffectMul = sigilStrengthMul(state);
  const goldFraction = pendingErinyes
    ? 0
    : pendingAstiwihad
      ? 1
      : remainingGoldFraction(state, sigilKatabasisBonus(state, 'gold', sigilEffectMul));
  const goldKept = floor(mul(floor(goldAtDescent), goldFraction));

  // Remaining maleficia: each rolls independently against the remaining chance (02 §6/§8). Cimejes
  // #66 lifts the chance; Erinyes zeros it, Astiwihad maxes it.
  const chance = pendingErinyes
    ? 0
    : pendingAstiwihad
      ? 1
      : remainingMaleficiaChance(state, sigilKatabasisBonus(state, 'maleficia', sigilEffectMul));
  // The private item safe (Custody VIP) keeps ONE copy of its maleficium for certain, with no
  // draw, so a descent without a safe item leaves the RNG stream byte-identical (ADR-011). It was
  // judged at `enterKatabasis` (open safe, owned item). Erinyes zeroes the carry-over outright and
  // wins over the safe, as the commit-side mutex does for every other carry-over.
  let safe = pendingErinyes ? undefined : state.lifetime.safeItem;
  const maleficiaKept: string[] = [];
  const maleficiaLost: string[] = [];
  for (const m of state.lifetime.maleficia) {
    if (safe !== undefined && m === safe) {
      maleficiaKept.push(m);
      safe = undefined; // one copy only
    } else if (rng.chance(chance)) maleficiaKept.push(m);
    else maleficiaLost.push(m);
  }

  // Remaining reprobates: a fraction of the pool survives the descent. Camio #53 lifts it.
  const reprobates = Math.floor(
    state.lifetime.reprobates *
      remainingReprobateFraction(state, sigilKatabasisBonus(state, 'reprobate', sigilEffectMul)),
  );

  const lifetime: LifetimeState = {
    gold: goldKept,
    influence: ZERO,
    maxInfluence: bn(BASE_MAX_INFLUENCE), // sin/sigil/maleficia modifiers raise this once they exist
    reprobates,
    acolytes: [], // the old retinue goes; the new one is recruited below (ADR-042)
    invocations: {}, // all invocations dispelled (02 §7)
    invocationDurations: {}, // …and any apex duration counters (Aurevora) clear
    maleficia: maleficiaKept,
    // Morpheus's mercy (03 §2.4): the Emptio list survives the descent so the maleficia surfaced
    // in this lifetime are not lost. Otherwise the list clears (02 §6).
    emptioList: pendingAstiwihad ? [...state.lifetime.emptioList] : [],
    maleficiaPrices: pendingAstiwihad ? { ...state.lifetime.maleficiaPrices } : {},
    indagatioInvestPercent: 0, // the new lifetime pours nothing into the Search until set again
    maleficiaBuffs: {}, // single-use maleficia buffs end with the lifetime
    callBuffs: [], // incoming-call timed buffs end with the lifetime
    actionQueue: [], // uncompleted actions fizzle
    autoRepeat: [], // and nothing carries an auto-repeat into the new lifetime
    hoard: ZERO, // liquidated at descent (the payout folded into goldAtDescent)
    syngraphae: [], // the terms lapse at the account close; contracts are chosen anew each lifetime
    // accountAge / accountIncome / safeItem / assetTracingElapsed are intentionally omitted: the
    // account reopens at the next lifetime's first deposit.
    generationPool: 0, // pools reset with the fresh lifetime
    suicidePool: 0,
    murderPool: 0,
    reprobateCostPool: 0, // invocation reprobate-cost accrual resets too
    // The inbox is mail history: it persists across descents (it is never wiped). Carrying it over
    // also keeps `deliverEmails`' once-per-id dedup intact between lifetimes, so a story beat gated on
    // a monotonic tally (a soul-threshold bulletin, Fausto #5's door-knock) is delivered once and
    // never replays on the next return. The arm timers ride along so a mid-arming timed/random email
    // keeps its schedule across the descent instead of re-arming from scratch.
    inbox: state.lifetime.inbox,
    emailArmedAt: state.lifetime.emailArmedAt,
    // The Fausto flags travel with the inbox they describe: the threat-reply branch stays closed once
    // sent, and the curse stays in force for as long as its letter remains undeleted ("quamdiu haec
    // verba manent") rather than silently lifting on the descent.
    ...(state.lifetime.flagFCThreatSent === true ? { flagFCThreatSent: true } : {}),
    ...(state.lifetime.flagFaustoCurse === true ? { flagFaustoCurse: true } : {}),
    // flagFatherMad / flagReubenDead are top-level and carry across. pendingErinyes /
    // pendingAstiwihad / apexInvoked are intentionally omitted — the new lifetime starts clean, so a
    // new apex kind can be invoked next lifetime.
  };

  // The months below (ADR-044): this is the one place a descent moves the calendar. The letters of
  // the absence are dated within it, from the state as it stood at departure.
  const calendar = calendarAfterDescent(state.calendar);
  const { departureSin: _departed, ...world } = state.world;
  const returned = deliverAbsenceMail(
    { ...state, lifetime, calendar, world },
    state,
    calendar.at,
    now,
  );

  return {
    // The new lifetime opens with its retinue already at the Ira cap, not a tick later, so the Altar
    // Room the player rises into shows the acolytes it will have.
    state: autoRecruitAcolytes({
      ...returned,
      inKatabasis: false, // descent complete — the new lifetime ticks again
      rngState: rng.state,
      lastTickAt: now,
      katabasisCount: state.katabasisCount + 1,
      // Erinyes stacks a permanent ×2 player-efficiency multiplier on every Katabasis it was
      // pending for. Read by computeModifiers as 2 ** stacks.
      ...(pendingErinyes
        ? { erinyesEfficiencyStacks: (state.erinyesEfficiencyStacks ?? 0) + 1 }
        : {}),
    }),
    recap: {
      goldKept,
      reprobatesKept: reprobates,
      maleficiaKept,
      maleficiaLost,
      soulsCarried: floor(state.souls),
    },
  };
}
