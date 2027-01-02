// The incoming-call ("calls-in") catalogue — STRUCTURAL data only. The canonical content is
// `docs/PANVITIUM-CALLS-IN.md`: every call you can RECEIVE, its caller, class, requirements, and
// choices. This file mirrors that catalogue's structure; the option *labels* (user-facing English)
// live in `strings.phone.callIn.calls` (ADR-020), joined here by id in `game/callIn.ts`. The option
// *sub-labels* are not authored prose — they are generated from each choice's structured `effects`
// (see `describeCallInEffects`), so the line under an option always reads out its real effect.
//
// The effects are LIVE: answering a call applies the chosen option's `effects` through the sim's
// `applyCallEffects` (the store's `answerCall`), which the sim owns (`callBuffs.ts`, ADR-022). This
// file stays the structural catalogue; the effect TYPES + application logic live in the sim.
//
// Every call is a recording: its `<id>.mp3` lives in apps/web/public/assets/panvitium/music/. The
// choice arrays MUST stay the same length and order as the matching `strings` choices —
// `callIn.test.ts` pins that.

import type { CallBuffField, CallInEffect } from '@panvitium/sim';
import { ASSET_BASE } from './degrade.data.js';

// The effect + buff-field TYPES are owned by the sim (`callBuffs.ts`), which also APPLIES them
// (`applyCallEffects`) — game logic stays framework-free per ADR-022. Re-exported here so the
// view-model (`game/callIn.ts`) and tests keep importing them from the catalogue's module.
export type { CallInEffect };
export type BuffField = CallBuffField;

/** Selection class (docs "Selection model"). Drives the weighted draw. */
export type CallInClass = 'buff-positive' | 'buff-tradeoff' | 'lore' | 'easter-egg';

/** Eligibility predicate for a call (docs "Requirements"). Absent fields impose no constraint. */
export interface CallRequirements {
  /** Minimum lifetime descents (`state.katabasisCount`). */
  katabasisCountMin?: number;
  /**
   * Whether the Fausto "friendly" branch must be open (`true`) or closed (`false`). Maps to the real
   * `flagFCThreatSent` flag: friendly ≡ the threat reply was never sent. Gates the mutually-exclusive
   * Succubus (friendly) / Astiwihad (hostile) lines, and the hostile-only Journalist / a-name-to-burn.
   */
  fcFriendly?: boolean;
  /** Email ids that must already sit in the inbox (e.g. Father Emil Stahl before he calls). */
  emails?: readonly string[];
  /** Opera action ids that must already be unlocked (the sim's `actionUnlocked`), e.g. `imperium`
   *  before Father Stahl can be commanded. */
  actions?: readonly string[];
}

/**
 * The timed-multiplier modifier fields a call buff/debuff can touch (`CallBuffField` in the sim):
 * the upstream + side economies, never the one-for-one cull (docs "The cull is one for one").
 * Display names live in `strings.phone.callIn.fields`; the natural-language sub-label is generated
 * from these in `game/callIn.ts`. `CallInEffect` (imported above) is the applied-effect union: a
 * `timedMul` factor above 1 reads as a buff (increases / doubles / triples), below 1 as a debuff.
 */

/** Structural shape of one choice: the decline marker plus its mechanical effects (label is strings). */
export interface CallInChoiceData {
  /** The "let it go" / "hang up" / "no, thanks" option — readable warm gold, never a faded grey. */
  dim?: boolean;
  /**
   * The option is offered only while these are met, checked when the call is answered (the same
   * predicate as a call's own `requires`); absent ≡ always offered. A hidden option leaves no gap:
   * the shown options keep their catalogue index for the effect lookup (`CallInChoiceView.index`).
   */
  requires?: CallRequirements;
  /** The effects this option applies (the spec for the pending engine; drives the displayed sub-label).
   *  Omitted/empty for a `nothing()` option (decline, lore, easter egg) — those show no sub-label. */
  effects?: readonly CallInEffect[];
  /** What the pick leads to: a further beat of the conversation. Absent: the pick ends the call. */
  next?: CallBeatData;
}

/**
 * A beat of a call after a pick: the caller's next recording, or a silence, then the beat's own
 * choices. A beat with no choices ends the call when it does. Its copy (a recording's typed
 * fallback, the choice labels) sits under the picked choice's `next` in the strings.
 */
export interface CallBeatData {
  /** The recording that plays (`<recording>.mp3` in `music/`). Absent: a silent beat. */
  recording?: string;
  /** A silent beat's length in seconds, counted from the pick. */
  silenceSec?: number;
  /** The choices offered once the beat is over; empty: the call ends with it. */
  choices: readonly CallInChoiceData[];
}

/**
 * The choice a catalogue `path` names: the index picked at each beat, from the opening choices on.
 * `undefined` when the path leaves the tree.
 */
export function choiceAtPath(
  choices: readonly CallInChoiceData[],
  path: readonly number[],
): CallInChoiceData | undefined {
  let level = choices;
  let found: CallInChoiceData | undefined;
  for (const i of path) {
    found = level[i];
    if (!found) return undefined;
    level = found.next?.choices ?? [];
  }
  return found;
}

/** How long a call buff (and the debuff paired with it) lasts: 15 minutes of play. */
const BUFF_SEC = 15 * 60;

/** Structural shape of one incoming call. Text is joined from `strings` by `id`. */
export interface CallInData {
  id: string;
  /** A recording plays (`speaking`) vs. a typed line is written out (`type`). Every real call is a
   *  recording; the typed path stays supported for any future fileless call. */
  audio: boolean;
  /** The opening recording's file stem, when it is not the call's id. */
  recording?: string;
  /** Whether tapping the stage may cut a recording or a silence short. Absent ≡ true. */
  skippable?: boolean;
  /** Weighted-draw class. */
  class: CallInClass;
  /** Eligibility predicate; omitted ≡ always eligible. */
  requires?: CallRequirements;
  /** Ordered choices — index-aligned with the strings catalogue. */
  choices: readonly CallInChoiceData[];
}

/** Base path for the call recordings + the vibration loop (`<call-id>.mp3`). */
export const CALL_AUDIO_BASE = `${ASSET_BASE}/music/`;
/** The looped ring/haptic cue played while a call is incoming. */
export const VIBRATION_SRC = `${CALL_AUDIO_BASE}smartphone_vibration.mp3`;

// Background plates (crossfaded by phase, composited through the degradation pass). Base =
// resting/"call over"; call-in = ringing (room-level); answering = the answered "voice in the room".
export const CALL_PLATE_BASE = `${ASSET_BASE}/backgrounds/studio_complete.png`;
export const CALL_PLATE_RING = `${ASSET_BASE}/backgrounds/studio_complete_call-in.png`;
export const CALL_PLATE_ANSWERING = `${ASSET_BASE}/backgrounds/studio_complete_call-answering.png`;

/**
 * The incoming calls, in catalogue order (docs/PANVITIUM-CALLS-IN.md). Every call has a recording in
 * `music/`; the typed lines from the design prototype (`dying-soul`, `fausto-feeler`) are not part of
 * the canonical catalogue and are dropped.
 */
export const CALLS_IN: readonly CallInData[] = [
  // ── Positive buffs (clean upside) ──
  {
    id: 'the-cycle-turns',
    audio: true,
    class: 'buff-positive',
    choices: [
      {
        effects: [{ kind: 'timedMul', field: 'goldGainMul', factor: 1.33, durationSec: BUFF_SEC }],
      },
      {
        effects: [
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 1.33, durationSec: BUFF_SEC },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'eager-hands',
    audio: true,
    class: 'buff-positive',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 1.33, durationSec: BUFF_SEC },
        ],
      },
      {
        effects: [
          { kind: 'timedMul', field: 'influenceGainMul', factor: 1.33, durationSec: BUFF_SEC },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'a-good-find',
    audio: true,
    class: 'buff-positive',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'indagatioEfficiencyMul', factor: 2, durationSec: BUFF_SEC },
        ],
      },
      {
        effects: [{ kind: 'timedMul', field: 'goldGainMul', factor: 1.25, durationSec: BUFF_SEC }],
      },
      { dim: true },
    ],
  },
  {
    id: 'the-discipline-swells',
    audio: true,
    class: 'buff-positive',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'playerEfficiencyMul', factor: 1.33, durationSec: BUFF_SEC },
        ],
      },
      {
        effects: [
          { kind: 'timedMul', field: 'acolyteEfficiencyMul', factor: 1.33, durationSec: BUFF_SEC },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'doing-nothing',
    audio: true,
    class: 'buff-positive',
    choices: [
      // "I will join them" was an offline-progress boost (buff(offlineRate, x3, 8h)); offline
      // progression was retired (ADR-032), so it is re-homed onto the resource that now stands in for
      // time away, Desidia (ADR-034): it triples both the Desidia banked while away and the Desidia
      // invocations generate in play (Blob, Morpheus). Its timer, like every call buff, ticks down
      // only while the game runs, so a buff held through an absence lifts that whole absence.
      {
        effects: [{ kind: 'timedMul', field: 'desidiaGainMul', factor: 3, durationSec: 75 }],
      },
      { effects: [{ kind: 'killReprobatesPct', pct: 10 }] },
      { dim: true },
    ],
  },

  // ── Tradeoff buffs (a strong buff bought with a real cost) ──
  {
    id: 'the-looting',
    audio: true,
    class: 'buff-tradeoff',
    requires: { katabasisCountMin: 1 },
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'acolyteEfficiencyMul', factor: 2, durationSec: BUFF_SEC },
          { kind: 'timedMul', field: 'influenceRegenRate', factor: 1 / 1.5, durationSec: BUFF_SEC },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'blood-in-the-cage',
    audio: true,
    class: 'buff-tradeoff',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'goldGainMul', factor: 2, durationSec: BUFF_SEC },
          { kind: 'loseReprobatesPct', pct: 10 },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'the-shipment',
    audio: true,
    class: 'buff-tradeoff',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 2, durationSec: BUFF_SEC },
          { kind: 'spendGoldPct', pct: 16.5 },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'a-name-to-burn',
    audio: true,
    class: 'buff-tradeoff',
    requires: { fcFriendly: false },
    choices: [
      {
        effects: [
          { kind: 'permanentMul', field: 'maxInfluence', factor: 1.1 },
          { kind: 'spendGoldPct', pct: 50 },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'parish',
    audio: true,
    class: 'buff-tradeoff',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 2, durationSec: BUFF_SEC },
          { kind: 'timedMul', field: 'influenceRegenRate', factor: 0.5, durationSec: BUFF_SEC },
        ],
      },
      {
        effects: [
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 2, durationSec: BUFF_SEC },
          { kind: 'spendGoldPct', pct: 25 },
        ],
      },
      { dim: true },
    ],
  },
  {
    id: 'ministry',
    audio: true,
    class: 'buff-tradeoff',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'influenceRegenRate', factor: 2, durationSec: BUFF_SEC },
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 0.5, durationSec: BUFF_SEC },
        ],
      },
      { effects: [{ kind: 'killReprobatesPct', pct: 15 }] },
      { dim: true },
    ],
  },
  {
    id: 'social-platform',
    audio: true,
    class: 'buff-tradeoff',
    choices: [
      {
        effects: [
          { kind: 'timedMul', field: 'influenceRegenRate', factor: 2, durationSec: BUFF_SEC },
          { kind: 'timedMul', field: 'reprobateGenMul', factor: 0.5, durationSec: BUFF_SEC },
        ],
      },
      {
        effects: [
          { kind: 'timedMul', field: 'influenceRegenRate', factor: 2, durationSec: BUFF_SEC },
          { kind: 'spendGoldPct', pct: 25 },
        ],
      },
      { dim: true },
    ],
  },

  // ── Lore (narrative, no resource effect; once-only) ──
  {
    id: 'the-ward',
    audio: true,
    class: 'lore',
    // Gated on the two set-up emails having been received. The inbox is a permanent, per-email
    // "received" record (deduped, survives deletion, persists across Katabasis), so each id's presence
    // is its received-flag; the call requires both (`parish-1` always comes before `parish-2`, so it
    // needs no mention). No part of it can be skipped.
    requires: { emails: ['fr-stahl-2', 'parish-2'] },
    skippable: false,
    choices: [
      // The secret answer, offered once Father Greaves has written about Clare Ashby (his letter
      // arrives after the hidden rectory number is dialled) and the Imperium rite is unlocked: name
      // her, hold three seconds of silence, then [IMPERIUM]. Stahl, at Maren Holt's side on the
      // ward, kills her and then himself while `imperium.mp3` plays; the flag sends the local news
      // and its achievement.
      {
        requires: { emails: ['fr-greaves-1'], actions: ['imperium'] },
        next: {
          silenceSec: 3,
          choices: [
            {
              effects: [{ kind: 'setFlag', flag: 'flagMarenDead' }],
              next: { recording: 'imperium', choices: [] },
            },
          ],
        },
      },
      { dim: true },
    ],
  },
  {
    id: 'the-journalist',
    audio: true,
    class: 'lore',
    requires: { katabasisCountMin: 5, fcFriendly: false },
    // Eight identical retorts — the joke is that every option is the same.
    choices: [{}, {}, {}, {}, {}, {}, {}, {}],
  },
  {
    id: 'succubus',
    audio: true,
    class: 'lore',
    // The friendly branch of the Fausto arc: it can only ring once his first letter (fausto-1) has
    // actually arrived, so the Succubus never calls before the arc that summons her has begun.
    // Astiwihad (the hostile branch) is already gated behind fcFriendly:false, which can only be true
    // once the threat was sent, in answer to his second letter, so this keeps the two
    // mutually-exclusive lines symmetric: both require the first Fausto letter.
    requires: { fcFriendly: true, emails: ['fausto-1'] },
    choices: [{ dim: true }, {}],
  },
  {
    id: 'astiwihad',
    audio: true,
    class: 'lore',
    requires: { fcFriendly: false },
    choices: [{ dim: true }, {}],
  },

  // ── Easter eggs (rare collectibles; once-only) ──
  { id: 'tormented-soul', audio: true, class: 'easter-egg', choices: [{ dim: true }] },
  { id: 'ISP-change', audio: true, class: 'easter-egg', choices: [{ dim: true }] },
] as const;

/** Catalogue order, by id — the stable bag the selector draws from. */
export const CALL_IN_ORDER: readonly string[] = CALLS_IN.map((c) => c.id);

/** Index by id for O(1) lookup in the view-model. */
export const CALL_IN_BY_ID: Record<string, CallInData> = Object.fromEntries(
  CALLS_IN.map((c) => [c.id, c]),
);

/** Lore + easter-egg calls are once-only (docs "Selection model"); buffs can recur. */
export function isOnceOnly(cls: CallInClass): boolean {
  return cls === 'lore' || cls === 'easter-egg';
}
