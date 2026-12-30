/**
 * The impact-feedback email engine (Phase 5.2, content authored in 05). Emails are delivered as the
 * in-world consequences of the player's descent: the household steward reacting to the float, world
 * newsletters surfacing the corruption the player is selling, the parish and the diocese sharpening
 * toward the endgame, the adversary who shares the secret, and the madman who built the room. This
 * module owns *which* emails fire and *when* (pure, deterministic, sim-side); the sender / subject /
 * body / replies copy lives in the strings catalog keyed by the same id, so content can change
 * without touching the sim.
 *
 * Trigger kinds (05 §triggers):
 *   - IMMEDIATE: delivered the first tick `eligible` holds (soul thresholds, Sin-level gates, …).
 *   - TIMED: armed the first tick `eligible` holds, delivered `delaySeconds` later (the "X minutes
 *     after returning from the Nth katabasis / after Plutus / after a Sin-level threshold" beats).
 *   - RANDOM: armed on eligibility, delivered a *deterministic* per-lifetime offset later (within
 *     `randomWindow`). The offset is derived from a side hash of stable per-lifetime keys, so it
 *     consumes NONE of the shared mulberry32 stream — existing saves keep their RNG sequence
 *     byte-identical (ADR-011), and the schedule is still reproducible across reload.
 *
 * Beside them runs the world correspondence (`bulletins.ts`, ADR-045): background letters keyed to how
 * far the player's work has reached, sent one at a time with a gap between. An email with several
 * copies picks one when it becomes an inbox entry, and the entry keeps that choice and its date in the
 * game's world for good (ADR-044).
 *
 * Arm timestamps live on `lifetime.emailArmedAt` and persist across Katabasis with the inbox, so a
 * once-delivered email is never re-armed and the per-id dedup below holds for the whole game.
 */
import { gte, bn } from './bignum.js';
import { sinLevel } from './progression.js';
import { relationshipTier } from './syngraphae.js';
import { callPlaced } from './phone.js';
import {
  BULLETIN_DEFS,
  byStage,
  deliverBulletin,
  publisherClosed,
  WORLD_MAIL_LEAD_GAP_SECONDS,
} from './bulletins.js';
import { civilDaysBetween, civilParts } from './calendar.js';
import { worldStage } from './world.js';
import { SINS, type GameState, type ReceivedEmail } from './state.js';

/** The people who write to the player, as opposed to the newsletters and parish bulletins. */
export type EmailPerson = 'gideon' | 'tom' | 'crane' | 'stahl' | 'greaves' | 'fausto' | 'reuben';

/** A catalog email and the (id-keyed) conditions that schedule it. */
export interface EmailDef {
  /** Id — also the strings-catalog key (`strings.emails.catalog[id]`). */
  id: string;
  /** Who wrote it, when a person did: their next letter closes the replies to this one. */
  person?: EmailPerson;
  /** The email is armed (timed/random) or delivered (immediate) the first tick this holds. */
  eligible: (state: GameState) => boolean;
  /** Fixed delay in seconds after arming before delivery. Omitted / 0 = immediate (no arming). */
  delaySeconds?: number;
  /**
   * When set, a random once-delivered newsletter: delivered a deterministic offset (drawn from this
   * [minSeconds, maxSeconds] window) after the eligibility arm, rather than a fixed delay. Since the
   * inbox persists across Katabasis, each newsletter still arrives at most once per game.
   */
  randomWindow?: readonly [number, number];
  /** The copy to send when the email has several, chosen at delivery and frozen into the entry. */
  variant?: (state: GameState) => string | undefined;
  /** Immutable numbers the copy quotes, frozen into the entry. */
  vars?: (state: GameState) => Readonly<Record<string, number>>;
  /**
   * Extra condition re-checked AT FIRE TIME (after the delay/offset elapses). The email delivers
   * only while this also holds — e.g. Plutus still active. Defaults to always-true.
   */
  fireGate?: (state: GameState) => boolean;
}

// ── Trigger helpers (05 derived values) ───────────────────────────────────────

/** Sum of the eight Cardinal-Sin levels (each `sinLevel` floored). */
export function totalSinLevel(state: GameState): number {
  let n = 0;
  for (const s of SINS) n += sinLevel(state.devotion[s]);
  return n;
}

/** True when every one of the eight Cardinal Sins is at level `n` or higher. */
function allSinsAtLeast(state: GameState, n: number): boolean {
  return SINS.every((s) => sinLevel(state.devotion[s]) >= n);
}

/** Living count of an invocation (0 when absent). */
const invCount = (state: GameState, id: string): number => state.lifetime.invocations[id] ?? 0;

const soulsAtLeast = (state: GameState, threshold: number): boolean =>
  gte(state.totalSoulsObtained, bn(threshold));

const fatherMad = (state: GameState): boolean => state.flagFatherMad === true;
/** True once an email has arrived (a deleted one still counts: it was received). */
const received = (state: GameState, id: string): boolean =>
  state.lifetime.inbox.some((e) => e.id === id);
/** True once an email arrived at least `seconds` ago, by the save's clock. */
const receivedSince = (state: GameState, id: string, seconds: number): boolean =>
  state.lifetime.inbox.some(
    (e) => e.id === id && state.lastTickAt >= e.receivedAt + seconds * 1000,
  );
const reubenDead = (state: GameState): boolean => state.flagReubenDead === true;
const fcThreatSent = (state: GameState): boolean => state.lifetime.flagFCThreatSent === true;

/**
 * Deterministic per-lifetime delivery offset (seconds) for a random newsletter. Derived from a FNV-1a
 * hash of stable per-lifetime keys (game start, katabasis count, email id) — NOT from the shared RNG
 * stream — so the schedule is reproducible and the mulberry32 sequence stays byte-identical (ADR-011).
 */
function randomDelaySeconds(
  state: GameState,
  id: string,
  [min, max]: readonly [number, number],
): number {
  const key = `${state.startedAt}:${state.katabasisCount}:${id}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const frac = (h >>> 0) / 0x100000000;
  return min + frac * (max - min);
}

/** Days after which the ward report is written as a look back and not as that day's news. */
const WARD_REPORT_FRESH_DAYS = 3;
/** The date of the night on the ward (a save that set the flag without one falls back to today). */
const wardDate = (state: GameState): number => state.wardAt ?? state.calendar.at;

// ── The catalog (05) ──────────────────────────────────────────────────────────

const MIN = 60;
/** Random-newsletter delivery window: any time in the first ~10 minutes after it becomes eligible. */
const NEWSLETTER_WINDOW: readonly [number, number] = [1 * MIN, 10 * MIN];

/**
 * Total-Sin-level gates for the Fausto and Reuben arcs. The 05 doc writes these as 10/20/30/40
 * (Fausto) and 5/15/25/35 (Reuben), assuming a higher Sin cap; the live MAX_SIN_LEVEL is 4, so the
 * eight Cardinal Sins sum to at most 32. We rescale the ladders to fit that ceiling while preserving
 * the staging (each beat strictly later than the last, the finale near — not beyond — the cap).
 * Reuben's last letter has no Sin gate: it keys to a billion souls.
 */
const FAUSTO_SIN_GATE = { one: 10, two: 18, three: 25, four: 31 } as const;
const REUBEN_SIN_GATE = { one: 5, two: 13, three: 21 } as const;

/**
 * The authored email catalog (05). Ordered roughly by the arc — household, world newsletters, the
 * Church, the adversary, the madman — so a full inbox reads sensibly. World-newsletter eligibility
 * re-keyed with the Depraedatio gold rework: the per-Sin Mercatus depth gates (tier N ≈ depth N)
 * retired with the trades, so the sin-flavoured beats now key to the SIN LEVEL that gated the old
 * depth (a depth-2/3 trade implied its Sin at level ≥ 1), and the finance beat (markets) to the
 * Depraedatio reserve reaching Relationship Tier II (10,000 gold).
 */
export const EMAIL_DEFS: readonly EmailDef[] = [
  // ── Household — Gideon Reyes, the steward ──
  {
    id: 'gideon-1',
    person: 'gideon',
    eligible: (s) => s.katabasisCount >= 1,
    delaySeconds: 2 * MIN,
  },
  {
    id: 'gideon-2',
    person: 'gideon',
    eligible: (s) => s.katabasisCount >= 2,
    delaySeconds: 2 * MIN,
  },
  {
    id: 'gideon-3',
    person: 'gideon',
    eligible: (s) => invCount(s, 'plutus') > 0,
    delaySeconds: 5 * MIN,
    fireGate: (s) => invCount(s, 'plutus') > 0, // only if Plutus is still active at the 5-min mark
  },
  {
    id: 'gideon-4',
    person: 'gideon',
    eligible: (s) => s.lifetime.maleficia.includes('thirty_pieces_of_silver'),
    delaySeconds: 5 * MIN,
  },

  // ── The world / commerce — random, once per run; the gates land them as consequences ──
  {
    // The finance press notices the capital at work: the reserve reaches Relationship Tier II.
    id: 'newsletter-markets',
    eligible: (s) => relationshipTier(s) >= 2,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'strained'], [4, 'crisis']),
  },
  {
    id: 'newsletter-class-action',
    eligible: (s) => sinLevel(s.devotion.gula) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'strained'], [4, 'crisis']),
  },
  {
    id: 'newsletter-health',
    eligible: (s) => sinLevel(s.devotion.acedia) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [1, 'strained'], [3, 'crisis']),
  },
  {
    id: 'newsletter-local',
    eligible: () => true,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [1, 'strained'], [3, 'crisis']),
  },
  {
    id: 'newsletter-broker',
    eligible: () => true,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    id: 'newsletter-outrage',
    eligible: (s) => sinLevel(s.devotion.vanagloria) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    // The ordinary appeal is for coats, so it speaks of the cold only in the months that have it.
    id: 'newsletter-charity',
    eligible: () => true,
    randomWindow: NEWSLETTER_WINDOW,
    variant: (s) => {
      if (worldStage(s) >= 2) return 'crisis';
      const { month } = civilParts(s.calendar.at);
      return month >= 4 && month <= 9 ? 'ordinary-warm' : 'ordinary';
    },
  },
  {
    id: 'newsletter-wealth',
    eligible: () => true,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'strained'], [4, 'crisis']),
  },
  {
    id: 'newsletter-crime',
    eligible: (s) => sinLevel(s.devotion.ira) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [1, 'strained'], [3, 'crisis']),
  },
  {
    // Staged strictly after newsletter-health on the same Sin (the old depth-2 → depth-3 ladder).
    id: 'newsletter-attention',
    eligible: (s) => sinLevel(s.devotion.acedia) >= 2,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    id: 'newsletter-discipline',
    eligible: (s) => sinLevel(s.devotion.superbia) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    id: 'newsletter-seismic',
    eligible: () => true,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [3, 'corroborated']),
  },
  // The three Sins that had no letter of their own (ADR-045), on the same terms as the others.
  {
    id: 'newsletter-luxuria',
    eligible: (s) => sinLevel(s.devotion.luxuria) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    id: 'newsletter-avaritia',
    eligible: (s) => sinLevel(s.devotion.avaritia) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },
  {
    id: 'newsletter-tristitia',
    eligible: (s) => sinLevel(s.devotion.tristitia) >= 1,
    randomWindow: NEWSLETTER_WINDOW,
    variant: byStage([0, 'ordinary'], [2, 'crisis']),
  },

  // ── The Church — Father Tom, the parish bulletins, the diocese ──
  {
    id: 'fr-tom-1',
    person: 'tom',
    eligible: (s) => s.katabasisCount >= 1,
    delaySeconds: 12 * MIN,
    // His thanks for a gift can overtake this letter (Avaritia II at the first allocation menu), and
    // the lapse he speaks of is then already mended.
    variant: (s) => (received(s, 'fr-tom-2') ? 'after-gift' : undefined),
  },
  { id: 'parish-1', eligible: (s) => soulsAtLeast(s, 1e6) },
  { id: 'fr-tom-2', person: 'tom', eligible: (s) => sinLevel(s.devotion.avaritia) >= 2 },
  { id: 'bishop-crane', person: 'crane', eligible: (s) => allSinsAtLeast(s, 2) && !fatherMad(s) },
  {
    id: 'fr-stahl-1',
    person: 'stahl',
    eligible: (s) =>
      (allSinsAtLeast(s, 3) && !fatherMad(s)) || (allSinsAtLeast(s, 2) && fatherMad(s)),
  },
  { id: 'parish-2', eligible: (s) => soulsAtLeast(s, 1e7) },
  {
    // Father Stahl has seen the city turn: every Sin at level III, ten minutes on. Stahl #1 always
    // arrives first (it fires at every Sin III, or at II once the priest is mad). The letter once
    // answered a three-second burn of Panvitium, retired with the rite (ADR-039).
    id: 'fr-stahl-2',
    person: 'stahl',
    eligible: (s) => allSinsAtLeast(s, 3),
    delaySeconds: 10 * MIN,
  },
  { id: 'parish-3', eligible: (s) => soulsAtLeast(s, 1e8) && fatherMad(s) },
  {
    // The rectory: dialling the hidden number (982079, flashed in the code plates) reaches the old
    // pastor, who will not speak of Clare Ashby down a telephone line, so he writes. Keyed only to
    // the call: it arrives however early it is placed, and even after Father Stahl's ward call has
    // passed (a player who learns the story late carries it into the next playthrough). Its arrival
    // opens the Imperium answer to that call (`the-ward`).
    id: 'fr-greaves-1',
    person: 'greaves',
    eligible: (s) => callPlaced(s, 'the-rectory'),
    delaySeconds: 3 * MIN,
  },
  {
    // The local news of the ward: Father Stahl answered with Imperium, and commanded beside Maren
    // Holt. Its arrival earns "The Last Rite".
    id: 'newsletter-ward',
    eligible: (s) => s.flagMarenDead === true,
    delaySeconds: 2 * MIN,
    // The paper names the date of the night itself, however long the reader was away. After its last
    // edition it still prints this, as a single notice.
    variant: (s) => {
      if (publisherClosed(s, 'almanac')) return 'notice';
      return civilDaysBetween(wardDate(s), s.calendar.at) > WARD_REPORT_FRESH_DAYS
        ? 'delayed'
        : 'ordinary';
    },
    vars: (s) => ({ ward: wardDate(s) }),
  },

  // ── The adversary — Fausto Cescru ──
  {
    id: 'fausto-1',
    person: 'fausto',
    eligible: (s) => totalSinLevel(s) >= FAUSTO_SIN_GATE.one,
    delaySeconds: 7 * MIN,
  },
  {
    id: 'fausto-2',
    person: 'fausto',
    eligible: (s) => totalSinLevel(s) >= FAUSTO_SIN_GATE.two && !fcThreatSent(s),
    delaySeconds: 7 * MIN,
  },
  {
    id: 'fausto-3',
    person: 'fausto',
    eligible: (s) => totalSinLevel(s) >= FAUSTO_SIN_GATE.three && !fcThreatSent(s),
    delaySeconds: 7 * MIN,
  },
  {
    id: 'fausto-4',
    person: 'fausto',
    eligible: (s) => totalSinLevel(s) >= FAUSTO_SIN_GATE.four,
    delaySeconds: 7 * MIN,
  },
  {
    // The knock. While Reuben lives it follows his final warning ("I wrote off to the other fella to
    // come and stop you"), seven minutes on; with him dead no warning comes, and the mad priest is
    // enough to bring Fausto the moment the billion is reached.
    id: 'fausto-5',
    person: 'fausto',
    eligible: (s) =>
      soulsAtLeast(s, 1e9) &&
      (reubenDead(s) ? fatherMad(s) : receivedSince(s, 'reuben-4', 7 * MIN)),
  },

  // ── The madman — Reuben Marsh ──
  {
    id: 'reuben-1',
    person: 'reuben',
    eligible: (s) => totalSinLevel(s) >= REUBEN_SIN_GATE.one,
    delaySeconds: 39 * MIN,
  },
  {
    id: 'reuben-2',
    person: 'reuben',
    eligible: (s) => totalSinLevel(s) >= REUBEN_SIN_GATE.two,
    delaySeconds: 39 * MIN,
  },
  {
    id: 'reuben-3',
    person: 'reuben',
    eligible: (s) => totalSinLevel(s) >= REUBEN_SIN_GATE.three && !reubenDead(s),
    delaySeconds: 39 * MIN,
  },
  {
    // His final warning: a billion souls taken, and he is still alive. That tally does not by itself
    // mean his third letter has come (it keys to souls OFFERED, and a hoard offers none), so that is
    // checked too: this one stays the last.
    id: 'reuben-4',
    person: 'reuben',
    eligible: (s) => soulsAtLeast(s, 1e9) && !reubenDead(s) && received(s, 'reuben-3'),
    delaySeconds: 39 * MIN,
  },
];

/** Email ids whose DELIVERY carries a side effect on the state (resolved in `deliverEmails`). */
const CURSE_ON_DELIVERY = 'fausto-4';

/** The result of a delivery pass: the (possibly) new state and the ids delivered THIS pass. */
export interface DeliverResult {
  readonly state: GameState;
  /** Ids delivered on this pass, in catalog order — surfaced so the UI can cue per-email SFX (05). */
  readonly delivered: string[];
  /**
   * Ids whose requirement was met on this pass, in catalog order: a timed / random email arming, or
   * an immediate email delivering (it has no arm step). The moment the player EARNS the letter, not
   * its later arrival; surfaced so the UI can cue it then (Fausto's subliminal plates).
   */
  readonly triggered: string[];
}

/**
 * Arm and deliver the impact-feedback catalog, then at most one world bulletin, against the fully-advanced state. Immediate emails
 * fire as soon as eligible; timed/random emails arm on first eligibility (recorded in
 * `emailArmedAt`) and fire once their delay/offset elapses and any `fireGate` still holds. Each
 * email is delivered at most once per game (deduped by inbox id, and the inbox persists across
 * Katabasis). Pure; returns the same state reference and empty `delivered` / `triggered` when nothing
 * arms or fires.
 */
export function deliverEmails(state: GameState, now: number): DeliverResult {
  const have = new Set(state.lifetime.inbox.map((e) => e.id));
  let armed = state.lifetime.emailArmedAt;
  let armedChanged = false;
  const fired: EmailDef[] = [];
  const triggered: string[] = [];

  for (const def of EMAIL_DEFS) {
    if (have.has(def.id)) continue;
    if (!def.eligible(state)) continue;

    const immediate = (def.delaySeconds ?? 0) <= 0 && def.randomWindow === undefined;
    if (immediate) {
      if (def.fireGate === undefined || def.fireGate(state)) {
        fired.push(def);
        triggered.push(def.id);
      }
      continue;
    }

    // Timed / random: arm on first eligibility, then fire once the delay/offset has elapsed.
    const armedAt = armed[def.id];
    if (armedAt === undefined) {
      if (!armedChanged) {
        armed = { ...armed };
        armedChanged = true;
      }
      armed[def.id] = now;
      triggered.push(def.id);
      continue; // armed this tick; the earliest possible delivery is a later tick
    }
    const delaySec = def.randomWindow
      ? randomDelaySeconds(state, def.id, def.randomWindow)
      : (def.delaySeconds ?? 0);
    if (now >= armedAt + delaySec * 1000 && (def.fireGate === undefined || def.fireGate(state))) {
      fired.push(def);
    }
  }

  if (fired.length === 0 && !armedChanged) {
    const world = deliverBulletin(state, now);
    return {
      state: world.state,
      delivered: world.delivered === null ? [] : [world.delivered],
      triggered: [],
    };
  }

  const inbox =
    fired.length > 0
      ? [...state.lifetime.inbox, ...fired.map((def) => mkReceived(state, def, now))]
      : state.lifetime.inbox;
  // Fausto #4's delivery lays the curse (lifted later by deleting the email).
  const delivered = fired.map((d) => d.id);
  const curseLaid = delivered.includes(CURSE_ON_DELIVERY);
  let next: GameState = {
    ...state,
    lifetime: {
      ...state.lifetime,
      inbox,
      emailArmedAt: armed,
      ...(curseLaid ? { flagFaustoCurse: true } : {}),
    },
  };
  // Story mail neither waits for the background letters nor holds them back. A newsletter does count
  // as one of them, so the two never land on top of each other.
  if (fired.some((d) => d.randomWindow !== undefined)) {
    next = { ...next, world: { ...next.world, mailGap: WORLD_MAIL_LEAD_GAP_SECONDS } };
  }
  const world = deliverBulletin(next, now);
  if (world.delivered !== null) delivered.push(world.delivered);
  return { state: world.state, delivered, triggered };
}

/** A fresh, unread inbox entry: its date, copy and quoted numbers are fixed here for good. */
function mkReceived(state: GameState, def: EmailDef, now: number): ReceivedEmail {
  const variant = def.variant?.(state);
  return {
    id: def.id,
    receivedAt: now,
    readAt: null,
    sentAt: state.calendar.at,
    ...(variant !== undefined ? { variant } : {}),
    ...(def.vars !== undefined ? { vars: def.vars(state) } : {}),
  };
}

/** Count of unread emails (readAt === null), excluding deleted mail. */
export function unreadCount(state: GameState): number {
  let n = 0;
  for (const e of state.lifetime.inbox) if (e.readAt === null && !e.deleted) n += 1;
  return n;
}

/**
 * Apply the persistent consequence of answering an email (05 reply effects). Pure and deterministic;
 * idempotent (each branch only sets a permanent flag), so re-answering the same email never
 * double-applies. The human-readable spec for each branch is the reply's `effect` string in the
 * strings catalog (`strings.emails.catalog[id].replies[idx].effect`).
 */
export function applyEmailReplyEffect(state: GameState, id: string, replyIdx: number): GameState {
  switch (id) {
    // Father Tom #2, answer (2): the cruel reply turns the priest mad against the player.
    case 'fr-tom-2':
      return replyIdx === 1 ? { ...state, flagFatherMad: true } : state;
    // Reuben #2 / #3, answer (2): agreeing to "meet and explain" ends the mason, and the flag stops
    // the later Reuben letters. No soul: he dies uncorrupted, so there is nothing to claim.
    case 'reuben-2':
    case 'reuben-3':
      return replyIdx === 1 ? { ...state, flagReubenDead: true } : state;
    // Fausto #1, answer (1): the threat reply closes the friendly branch (#2/#3 never fire).
    case 'fausto-1':
      return replyIdx === 0
        ? { ...state, lifetime: { ...state.lifetime, flagFCThreatSent: true } }
        : state;
    default:
      return state;
  }
}

const PERSON_BY_EMAIL: ReadonlyMap<string, EmailPerson | undefined> = new Map(
  [...EMAIL_DEFS, ...BULLETIN_DEFS].map((d) => [d.id, d.person]),
);

/**
 * True once the same person has written again since this email: only their latest letter can be
 * answered. Read off the inbox's delivery order (entries are only ever appended), so letters
 * delivered on the same tick still have a latest one, and a deleted newer letter still counts, since
 * it was received. A reply already sent stands.
 */
export function emailReplyClosed(state: GameState, id: string): boolean {
  const person = PERSON_BY_EMAIL.get(id);
  if (person === undefined) return false;
  const { inbox } = state.lifetime;
  const at = inbox.findIndex((e) => e.id === id);
  return at >= 0 && inbox.slice(at + 1).some((e) => PERSON_BY_EMAIL.get(e.id) === person);
}

/**
 * Record the player's chosen reply to an email: store the reply index, mark the message read if it
 * wasn't, then apply the reply effect. Idempotent — re-answering overwrites the recorded index and
 * re-runs the (idempotent) effect. No-op (same reference) if the id isn't a live inbox entry, or if
 * its sender has written again since (`emailReplyClosed`).
 */
export function answerEmail(
  state: GameState,
  id: string,
  replyIdx: number,
  now: number,
): GameState {
  if (!state.lifetime.inbox.some((e) => e.id === id && !e.deleted)) return state;
  if (emailReplyClosed(state, id)) return state;
  const inbox = state.lifetime.inbox.map((e) =>
    e.id === id
      ? { ...e, answeredReply: replyIdx, answeredOn: state.calendar.at, readAt: e.readAt ?? now }
      : e,
  );
  const answered: GameState = { ...state, lifetime: { ...state.lifetime, inbox } };
  return applyEmailReplyEffect(answered, id, replyIdx);
}

/**
 * Flag an email as deleted. A flag rather than a removal so the once-only delivery dedup in
 * `deliverEmails` (which keys off inbox ids) can't be defeated by deleting then re-triggering.
 * Deleting Fausto #4 also lifts its curse (`flagFaustoCurse`) — the in-fiction "as long as these
 * words remain" tell. No-op (same reference) if the id is absent or already deleted.
 */
export function deleteEmail(state: GameState, id: string): GameState {
  if (!state.lifetime.inbox.some((e) => e.id === id && !e.deleted)) return state;
  const inbox = state.lifetime.inbox.map((e) => (e.id === id ? { ...e, deleted: true } : e));
  const lifetime =
    id === CURSE_ON_DELIVERY && state.lifetime.flagFaustoCurse === true
      ? { ...state.lifetime, inbox, flagFaustoCurse: false }
      : { ...state.lifetime, inbox };
  return { ...state, lifetime };
}

/** Mark a single email read (no-op if already read or absent). Pure. */
export function markEmailRead(state: GameState, id: string, now: number): GameState {
  if (!state.lifetime.inbox.some((e) => e.id === id && e.readAt === null)) return state;
  const inbox = state.lifetime.inbox.map((e) =>
    e.id === id && e.readAt === null ? { ...e, readAt: now } : e,
  );
  return { ...state, lifetime: { ...state.lifetime, inbox } };
}

/** Mark every unread email read (no-op if none unread). Pure. */
export function markAllEmailsRead(state: GameState, now: number): GameState {
  if (unreadCount(state) === 0) return state;
  const inbox = state.lifetime.inbox.map((e) => (e.readAt === null ? { ...e, readAt: now } : e));
  return { ...state, lifetime: { ...state.lifetime, inbox } };
}
