/**
 * The impact-feedback email engine (Phase 5.2, content authored in 05, timing ADR-048). Emails are
 * delivered as the in-world consequences of the player's descent: the household steward reacting to
 * the float, the county's own paper losing heart, the parish and the diocese sharpening toward the
 * endgame, the adversary who shares the secret, and the madman who built the room. This module owns
 * *which* emails fire and *when* (pure, deterministic, sim-side); the sender / subject / body /
 * replies copy lives in the strings catalog keyed by the same id, so content can change without
 * touching the sim.
 *
 * Trigger kinds (05 §triggers):
 *   - IMMEDIATE: delivered the first tick `eligible` holds (souls obtained).
 *   - TIMED: armed the first tick `eligible` holds, delivered `delaySeconds` later (the "X minutes
 *     after returning from the Nth katabasis / after Plutus / after an earlier letter" beats).
 * No randomness is involved, so the shared mulberry32 stream is never touched (ADR-011).
 *
 * What an email quotes is fixed when it becomes an inbox entry, and the entry keeps it and its date in
 * the game's world for good (ADR-044).
 *
 * Arm timestamps live on `lifetime.emailArmedAt` and persist across Katabasis with the inbox, so a
 * once-delivered email is never re-armed and the per-id dedup below holds for the whole game.
 */
import { bn, gte } from './bignum.js';
import { lastFairYear } from './calendar.js';
import { sinLevel } from './progression.js';
import { callPlaced } from './phone.js';
import { SINS, type GameState, type ReceivedEmail } from './state.js';

/** The people who write to the player, as opposed to the newsletters and parish bulletins. */
export type EmailPerson = 'gideon' | 'tom' | 'crane' | 'stahl' | 'greaves' | 'fausto' | 'reuben';

/** A catalog email and the (id-keyed) conditions that schedule it. */
export interface EmailDef {
  /** Id — also the strings-catalog key (`strings.emails.catalog[id]`). */
  id: string;
  /** Who wrote it, when a person did: their next letter closes the replies to this one. */
  person?: EmailPerson;
  /** The email is armed (timed) or delivered (immediate) the first tick this holds. */
  eligible: (state: GameState) => boolean;
  /** Fixed delay in seconds after arming before delivery. Omitted / 0 = immediate (no arming). */
  delaySeconds?: number;
  /** The copy to send when the email has several, chosen at delivery and frozen into the entry. */
  variant?: (state: GameState) => string | undefined;
  /** Immutable numbers the copy quotes, frozen into the entry. */
  vars?: (state: GameState) => Readonly<Record<string, number>>;
  /**
   * Extra condition re-checked AT FIRE TIME (after the delay elapses). The email delivers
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

/** Father Tom has turned: by the cruel reply to his second letter, or by the Bishop's letter. */
const fatherMad = (state: GameState): boolean => state.flagFatherMad === true;
/** True once an email has arrived (a deleted one still counts: it was received). */
const received = (state: GameState, id: string): boolean =>
  state.lifetime.inbox.some((e) => e.id === id);
const reubenDead = (state: GameState): boolean => state.flagReubenDead === true;
const fcThreatSent = (state: GameState): boolean => state.lifetime.flagFCThreatSent === true;

/** The date of the night on the ward (a save that set the flag without one falls back to today). */
const wardDate = (state: GameState): number => state.wardAt ?? state.calendar.at;

// ── The catalog (05) ──────────────────────────────────────────────────────────

const MIN = 60;

/**
 * Total-Sin-level gates for the Fausto and Reuben arcs (ADR-048), out of 32 (eight Sins at
 * MAX_SIN_LEVEL 4). Fausto's first and last letters have none: they follow the Church's.
 */
const FAUSTO_SIN_GATE = { two: 18, three: 23 } as const;
const REUBEN_SIN_GATE = { one: 2, two: 13, three: 21, four: 25 } as const;

/** Fausto's third letter, in either form: it carries his curse until it is deleted. */
export const CURSED_EMAIL_IDS: readonly string[] = ['fausto-3-foe', 'fausto-3-friend'];

/** The Almanac's numbers, in the order they are printed. */
const ALMANAC = [
  'newsletter-local',
  'almanac-fair',
  'almanac-fairground',
  'almanac-bridge',
  'almanac-last',
] as const;

/**
 * A number of the Almanac, sent the moment `souls` have been obtained. The paper only ever loses
 * heart, so none follows a later one: that can only come up in a save from before these thresholds.
 */
function almanac(id: (typeof ALMANAC)[number], souls: number, copy = 'retitled'): EmailDef {
  const later = ALMANAC.slice(ALMANAC.indexOf(id) + 1);
  return {
    id,
    eligible: (s) => soulsAtLeast(s, souls) && !later.some((l) => received(s, l)),
    variant: () => copy,
  };
}

/**
 * The authored email catalog (05). Ordered roughly by the arc (the household, the county's paper, the
 * Church, the adversary, the madman) so a full inbox reads sensibly. One person's letters stand in the
 * order they are written, since several can fall due on one pass.
 */
export const EMAIL_DEFS: readonly EmailDef[] = [
  // ── Household — Gideon Reyes, the steward ──
  {
    id: 'gideon-1',
    person: 'gideon',
    eligible: (s) => s.katabasisCount >= 1,
    delaySeconds: 7 * MIN,
  },
  {
    id: 'gideon-2',
    person: 'gideon',
    eligible: (s) => s.katabasisCount >= 2,
    delaySeconds: 7 * MIN,
  },
  {
    id: 'gideon-3',
    person: 'gideon',
    eligible: (s) => invCount(s, 'plutus') > 0,
    delaySeconds: 3 * MIN,
    fireGate: (s) => invCount(s, 'plutus') > 0, // only if Plutus is still active when the wait ends
  },
  {
    id: 'gideon-4',
    person: 'gideon',
    eligible: (s) => s.lifetime.maleficia.includes('thirty_pieces_of_silver'),
    delaySeconds: 1 * MIN,
  },
  {
    // Not after the next one, which finds the same insurers gone (an older save may hold that alone).
    id: 'gideon-insurer',
    person: 'gideon',
    eligible: (s) => soulsAtLeast(s, 9_734) && !received(s, 'gideon-renewal'),
    variant: () => 'ordinary',
  },
  {
    id: 'gideon-renewal',
    person: 'gideon',
    eligible: (s) => soulsAtLeast(s, 68_412),
    variant: () => 'ordinary',
  },

  // ── The county's own paper, from delight to despair, by the souls obtained ──
  almanac('newsletter-local', 24, 'trimmed'),
  {
    ...almanac('almanac-fair', 689),
    vars: (s) => ({ fairYear: lastFairYear(s.calendar.at) }),
  },
  almanac('almanac-fairground', 2_569),
  almanac('almanac-bridge', 34_090),
  almanac('almanac-last', 87_065),

  // ── The Church — Father Tom, the parish bulletins, the diocese ──
  {
    id: 'fr-tom-1',
    person: 'tom',
    eligible: (s) => s.katabasisCount >= 1,
    delaySeconds: 3 * MIN,
  },
  { id: 'parish-1', eligible: (s) => soulsAtLeast(s, 990) },
  {
    id: 'fr-tom-2',
    person: 'tom',
    eligible: (s) => s.katabasisCount >= 2,
    delaySeconds: 3 * MIN,
  },
  {
    // Its arrival turns Father Tom against the player (`deliverEmails`), if he has not turned already.
    id: 'bishop-crane',
    person: 'crane',
    eligible: (s) => s.katabasisCount >= 3 && !fatherMad(s),
    delaySeconds: 3 * MIN,
  },
  { id: 'fr-stahl-1', person: 'stahl', eligible: fatherMad, delaySeconds: 2 * MIN },
  { id: 'parish-2', eligible: (s) => soulsAtLeast(s, 784_065) },
  {
    // Never ahead of his first, which the shorter wait would otherwise allow. Its arrival lays Smitten
    // on the player (`deliverEmails`), which only his death lifts.
    id: 'fr-stahl-2',
    person: 'stahl',
    eligible: (s) => allSinsAtLeast(s, 2) && fatherMad(s) && received(s, 'fr-stahl-1'),
    delaySeconds: 1 * MIN,
  },
  { id: 'parish-3', eligible: (s) => soulsAtLeast(s, 851_059_943) },
  {
    // The rectory: dialling the hidden number (982079, flashed in the code plates) reaches the old
    // pastor, who will not speak of Clare Ashby down a telephone line, so he writes. Keyed only to
    // the call: it arrives however early it is placed, and even after Father Stahl's ward call has
    // passed (a player who learns the story late carries it into the next playthrough). Its arrival
    // opens the Imperium answer to that call (`the-ward`).
    id: 'fr-greaves-1',
    person: 'greaves',
    eligible: (s) => callPlaced(s, 'the-rectory'),
    delaySeconds: 1 * MIN,
  },
  {
    // The national news of the ward: Father Stahl answered with Imperium, and commanded beside Maren
    // Holt. Its arrival earns "The Last Rite". It names the date of the night itself, however long the
    // reader was away.
    id: 'newsletter-ward',
    eligible: (s) => s.flagMarenDead === true,
    delaySeconds: 1 * MIN,
    variant: () => 'ordinary',
    vars: (s) => ({ ward: wardDate(s) }),
  },

  // ── The adversary — Fausto Cescru ──
  {
    // Father Stahl puts the player before the Church, and somebody in the Church reports to Fausto.
    id: 'fausto-1',
    person: 'fausto',
    eligible: (s) => received(s, 'fr-stahl-1'),
    delaySeconds: 4 * MIN,
  },
  {
    // The threat is answered to this one. (A save from before could already have sent it.)
    id: 'fausto-2',
    person: 'fausto',
    eligible: (s) =>
      totalSinLevel(s) >= FAUSTO_SIN_GATE.two && received(s, 'fausto-1') && !fcThreatSent(s),
    delaySeconds: 4 * MIN,
  },
  {
    // The third letter, after the threat or without it: one of the two, never both, and both cursed. It
    // waits for the second, so that there is always time to send the threat.
    id: 'fausto-3-foe',
    person: 'fausto',
    eligible: (s) =>
      totalSinLevel(s) >= FAUSTO_SIN_GATE.three &&
      fcThreatSent(s) &&
      !received(s, 'fausto-3-friend'),
    delaySeconds: 4 * MIN,
  },
  {
    id: 'fausto-3-friend',
    person: 'fausto',
    eligible: (s) =>
      totalSinLevel(s) >= FAUSTO_SIN_GATE.three && !fcThreatSent(s) && received(s, 'fausto-2'),
    delaySeconds: 4 * MIN,
  },
  {
    // The knock: the parish has thanked its new friend, and his third letter has come.
    id: 'fausto-5',
    person: 'fausto',
    eligible: (s) => received(s, 'parish-3') && CURSED_EMAIL_IDS.some((id) => received(s, id)),
    delaySeconds: 3 * MIN,
  },

  // ── The madman — Reuben Marsh. Each letter waits for the one before it, so that a descent that
  // crosses two gates neither shuffles them nor closes the third's replies before it can be read. ──
  {
    id: 'reuben-1',
    person: 'reuben',
    eligible: (s) => totalSinLevel(s) >= REUBEN_SIN_GATE.one,
    delaySeconds: 2 * MIN,
  },
  {
    id: 'reuben-2',
    person: 'reuben',
    eligible: (s) => totalSinLevel(s) >= REUBEN_SIN_GATE.two,
    delaySeconds: 6 * MIN,
  },
  {
    id: 'reuben-3',
    person: 'reuben',
    eligible: (s) =>
      totalSinLevel(s) >= REUBEN_SIN_GATE.three && !reubenDead(s) && received(s, 'reuben-2'),
    delaySeconds: 7 * MIN,
  },
  {
    id: 'reuben-4',
    person: 'reuben',
    eligible: (s) =>
      totalSinLevel(s) >= REUBEN_SIN_GATE.four && !reubenDead(s) && received(s, 'reuben-3'),
    delaySeconds: 7 * MIN,
  },
];

/** Email ids whose DELIVERY carries a side effect on the state (resolved in `deliverEmails`). */
const SMITTEN_ON_DELIVERY = 'fr-stahl-2';
const FATHER_MAD_ON_DELIVERY = 'bishop-crane';

/**
 * Whether Smitten is on the player: laid by Father Stahl's second letter for the rest of the game,
 * deleted or not, and lifted only by his death (the ward call answered with Imperium).
 */
export function smittenActive(state: GameState): boolean {
  return state.flagSmitten === true && state.flagMarenDead !== true;
}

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
 * Arm and deliver the impact-feedback catalog against the fully-advanced state. Immediate emails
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

    const immediate = (def.delaySeconds ?? 0) <= 0;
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
    const delaySec = def.delaySeconds ?? 0;
    if (now >= armedAt + delaySec * 1000 && (def.fireGate === undefined || def.fireGate(state))) {
      fired.push(def);
    }
  }

  if (fired.length === 0 && !armedChanged) return { state, delivered: [], triggered: [] };

  const inbox =
    fired.length > 0
      ? [...state.lifetime.inbox, ...fired.map((def) => mkReceived(state, def, now))]
      : state.lifetime.inbox;
  const delivered = fired.map((d) => d.id);
  const curseLaid = delivered.some((id) => CURSED_EMAIL_IDS.includes(id));
  const next: GameState = {
    ...state,
    ...(delivered.includes(SMITTEN_ON_DELIVERY) ? { flagSmitten: true } : {}),
    ...(delivered.includes(FATHER_MAD_ON_DELIVERY) ? { flagFatherMad: true } : {}),
    lifetime: {
      ...state.lifetime,
      inbox,
      emailArmedAt: armed,
      ...(curseLaid ? { flagFaustoCurse: true } : {}),
    },
  };
  return { state: next, delivered, triggered };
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
    // Reuben #3, answer (2): agreeing to "meet and explain" ends the mason, and the flag stops his
    // last letter. (His second offered it too before ADR-048, and one delivered then still does.)
    // No soul: he dies uncorrupted, so there is nothing to claim.
    case 'reuben-2':
    case 'reuben-3':
      return replyIdx === 1 ? { ...state, flagReubenDead: true } : state;
    // Fausto #2, answer (1): the threat closes the friendly branch (the third letter is the foe's).
    // Before ADR-048 it was the answer to his first, and one delivered then still offers it.
    case 'fausto-1':
    case 'fausto-2':
      return replyIdx === 0
        ? { ...state, lifetime: { ...state.lifetime, flagFCThreatSent: true } }
        : state;
    default:
      return state;
  }
}

const PERSON_BY_EMAIL: ReadonlyMap<string, EmailPerson | undefined> = new Map(
  EMAIL_DEFS.map((d) => [d.id, d.person]),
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
 * Deleting Fausto's third letter also lifts its curse (`flagFaustoCurse`) — the in-fiction "as long as these
 * words remain" tell. No-op (same reference) if the id is absent or already deleted.
 */
export function deleteEmail(state: GameState, id: string): GameState {
  if (!state.lifetime.inbox.some((e) => e.id === id && !e.deleted)) return state;
  const inbox = state.lifetime.inbox.map((e) => (e.id === id ? { ...e, deleted: true } : e));
  const lifetime =
    CURSED_EMAIL_IDS.includes(id) && state.lifetime.flagFaustoCurse === true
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
