/**
 * Cross-cutting economy constants. This file and the `*.data.ts` tables are the source of
 * truth for numbers: they win over any doc. Comments here and across the sim that cite "the sheet" or
 * one of its tabs (`Globals`, `Logos`, ...) record where a number first came from, the economy
 * spreadsheet, retired on 2027-01-01.
 *
 * This file holds the cross-cutting SCALARS; the per-system tables (the other editable economy
 * knobs) live alongside their engines as pure data: `actions.data.ts`, `invocations.data.ts`,
 * `maleficia.data.ts`, `sigils.data.ts`. See DEVELOPMENT.md "Tuning the
 * economy" for the full map.
 */

/** Base passive gold gain per second (Globals: 2 gold/s; player tuning: raised 50% to 3). */
export const BASE_GOLD_PER_SECOND = 3;

/**
 * Base passive influence gain, as a fraction of maxInfluence per second (Globals: 0.005, unit
 * "% of max infl / s"). Influence is generated as a percentage of the maximum and capped there
 * (02 §1) — so gain/s = BASE_INFLUENCE_RATE × maxInfluence. (Supersedes the doc's flat "5/s".)
 */
export const BASE_INFLUENCE_RATE = 0.005;

/** Base maximum influence for a fresh lifetime; sin/sigil/maleficia modifiers raise it later. */
export const BASE_MAX_INFLUENCE = 100;

/** Base reprobate suicide chance per second, applied to the whole population (Globals: 0.0001). */
export const BASE_SUICIDE_RATE_PER_SECOND = 0.0001;

/**
 * Base reprobate generation per second, before *Vitium*-driven contributions (Globals).
 * Currently 0: no passive reprobate generation happens until a business is producing one (02 §9).
 * The `generationPool` mechanism is in place so a future Vitium slice can simply add to the rate.
 */
export const BASE_REPROBATE_GENERATION_PER_SECOND = 0;

/**
 * Base reprobate murder rate (kills / reprobate / second), applied to the whole population, before
 * sigil/maleficium/invocation modifiers. With reprobate subtypes removed, murder is a per-capita cull
 * of the single pool (re-anchored from the old per-Choleric rate). Pinned to the Globals sheet
 * (0.0002/s); the SHAPE (per-capita on total population) is likewise authoritative.
 */
export const BASE_MURDER_RATE_PER_SECOND = 0.0002;

/** Cumulative Devotion to reach Sin level X is DEVOTION_LEVEL_BASE^X souls (Globals: 180). */
export const DEVOTION_LEVEL_BASE = 180;

/** Cardinal Sins run level 0..4 (03 §1). */
export const MAX_SIN_LEVEL = 4;

/**
 * Skill intensity = ln(devotion)² / SKILL_INTENSITY_DIVISOR (Sins & Devotion sheet). The divisor is
 * 65.37, fixed against the sheet's sampled intensities (e.g. devotion 180 → 0.4125, 1e9 → 6.60).
 * (The sheet's formula-text "/0.6537" is a typo; the sampled values are authoritative.)
 */
export const SKILL_INTENSITY_DIVISOR = 65.37;

/**
 * Player tuning on top of the sheet's intensity curve: every Cardinal Sin skill's effect is divided
 * by 1.317. Applied inside `skillIntensity`, so each skill (the "by 1 + intensity" couplings in
 * `modifiers.ts`, the per-category success shifts, and the displayed skill value) weakens alike.
 */
export const SKILL_EFFECT_DIVISOR = 1.317;

/**
 * Katabasis carry-over base fractions (Globals). Each is raised additively by a Sin's per-level
 * effect (Sins & Devotion sheet rev 2026-06-12 — all three at +12.5%/level):
 *   - remaining gold %:           +12.5%/level Avaritia (Mammon, "Golden Hand")
 *   - remaining reprobate %:      +12.5%/level Tristitia (Leviathan, "Resignation")
 *   - remaining maleficia chance: +12.5%/level Superbia (Lucifer, "Morning Star")
 */
export const BASE_REMAINING_GOLD = 0.05; // Globals: 0.05 (5%)
export const BASE_REMAINING_MALEFICIA = 0.05; // Globals value 0.05 (the "(25%)" note is superseded)
export const BASE_REMAINING_REPROBATE = 0.05; // Globals: 0.05
export const REMAINING_GOLD_PER_AVARITIA_LEVEL = 0.125;
export const REMAINING_REPROBATE_PER_TRISTITIA_LEVEL = 0.125;
export const REMAINING_MALEFICIA_PER_SUPERBIA_LEVEL = 0.125;

/** Souls offered to the Eternal Sin to end the game (Globals: 8 × 180^4). */
export const ETERNAL_SIN_THRESHOLD = 8398080000;

// ── Apex invocation per-tick effects (03 §2.4) ───────────────────────────────
// Tunable magnitudes; the SHAPE of each effect is authoritative. (Astiwihad's old per-second mass-suicide chance retired with its
// re-homing as the world-still apex; see apex.ts.)

/**
 * Aurevora (apex Gula): an exponentially-rising gold sink paid against a similarly-rising boost to
 * the player's action efficiency (03 §2.4). Both ramp with the seconds the invocation has been
 * active — `base × growth^secondsActive` — guarded with `Number.isFinite`, so a runaway ramp
 * dispels rather than overflowing. Once the
 * drain takes gold to 0 the invocation is dispelled.
 */
export const AUREVORA_BASE_GOLD_DRAIN_PER_SECOND = 100;
export const AUREVORA_DRAIN_GROWTH_PER_SECOND = 1.05;
/** Efficiency multiplier base; `growth^secondsActive` (≥ 1 at t = 0, rising "similarly"). */
export const AUREVORA_EFFICIENCY_GROWTH_PER_SECOND = 1.05;

/**
 * Sins & Devotion sheet (rev 2026-06-12), per-level effects:
 * - Gula: each level removes a fifth of the negative tiers' weight (Bad/Terrible/Apocalyptic
 *   ×(1 − 0.2·L), level 4 → 20% of the negative weight remains; freed mass renormalizes across
 *   the rest).
 * - Luxuria: ×2 overall Logos efficiency per level.
 * - Ira: each level grants one acolyte (`maxAcolytes`, ADR-042). Its levels doubled Decimatio
 *   efficiency until that category was retired (ADR-038). The old ×1.33 Ira acolyte/invocation
 *   efficiency ladder is retired too: those channels are now the Tristitia (acolytes) and Ira
 *   (invocations) SKILL intensities.
 */
export const GULA_NEGATIVE_TIER_REDUCTION_PER_LEVEL = 0.2;
export const LUXURIA_LOGOS_EFF_PER_LEVEL = 2;

/**
 * Ceiling on the EFFECTIVE efficiency of a Logos rite (player tuning, rev 2027-01-01): player ×
 * Logos efficiency is capped here after every modifier, and both the influence cost and the outcomes
 * read the capped figure (`capEfficiency` in `modifiers.ts`). The uncapped multipliers stay as they
 * are in the bundle, so Indagatio and Emptio still feel the whole player efficiency.
 */
export const LOGOS_EFFICIENCY_CAP = 64;

/**
 * Maleficia enhancer magnitudes (03 §4 / Maleficia sheet). Each is an Opera-efficiency multiplier
 * applied as a separate `(1 + bonus)` factor (multiplicative composition, ADR-022). Items are
 * non-stackable, so the count is 0 or 1.
 */
export const ARS_SERPENS_LOGOS_BONUS = 0.33; // Ars Serpens: +33% Logos efficiency.
/**
 * Sigil-effect enhancers: each lifts all sigil effect strength by a flat `(1 + bonus)` factor
 * (Maleficia sheet). All three are non-stackable (count 0 or 1), so they compose additively here.
 */
export const SOLOMON_RING_SIGIL_BONUS = 0.66; // Solomon's Ring: +66% sigil effects.
export const PICATRIX_SIGIL_BONUS = 0.11; // Picatrix: +11% sigil effects.
export const TERAPHIM_SIGIL_BONUS = 0.04; // Teraphim: +4% sigil effects.

/** Reverse crucified (05): gold, influence and reprobate generation while Fausto's third letter is kept. */
export const REVERSE_CRUCIFIED_MUL = 0.33;
/** Smitten (05, ADR-048): influence generation from Father Stahl's second letter until his death. */
export const SMITTEN_INFLUENCE_MUL = 0.8;
