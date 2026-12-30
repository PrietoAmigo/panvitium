/**
 * The global game store (ADR-003: Zustand, selector subscriptions). It owns the authoritative
 * GameState and the save metadata, and delegates all logic to the pure session/persistence
 * helpers and the sim's `tick` / `startAction`. UI-only state (current room, open panel) lives in
 * components, not here.
 *
 * It also keeps transient, NON-persisted channels surfaced from the sim each tick: the last few
 * Logos outcomes (`logosLog`) and Indagatio / Emptio outcomes (`searchLog`), the maleficia Emptio
 * has just brought home, queued for their Unveiling, and the subliminal plates waiting to flash.
 * None of them is part of the save; nor are the device-local `preferences` (the Settings switches),
 * which live under their own localStorage key (see preferences.ts).
 */
import { create } from 'zustand';
import {
  ACTIONS,
  tick,
  startAction,
  depositThesaurus as depositThesaurusSim,
  withdrawThesaurus as withdrawThesaurusSim,
  investIndagatio as investIndagatioSim,
  divestIndagatio as divestIndagatioSim,
  signSyngrapha as signSyngraphaSim,
  toggleSafeItem as toggleSafeItemSim,
  computeModifiers,
  setDesidia,
  invoke,
  dispel,
  markDoppelgaengerSeen as markDoppelgaengerSeenSim,
  emptyHandedWarningDue,
  markEmptyHandedWarned,
  firstDescentDue,
  markFirstDescentSeen,
  markCallAnswered as markCallAnsweredSim,
  dialCode,
  dialNumber,
  assignAcolyteToAction,
  unassignAcolyteFromAction,
  setAutoRepeat,
  activateMaleficium as activateMaleficiumSim,
  unbindAllSigils,
  bindSigil as bindSigilSim,
  offerDevotion,
  offerEternal as offerEternalSim,
  commitKatabasis,
  enterKatabasis,
  markEmailRead as markEmailReadSim,
  markAllEmailsRead as markAllEmailsReadSim,
  answerEmail as answerEmailSim,
  deleteEmail as deleteEmailSim,
  applyCallEffects,
  bn,
  add,
  sub,
  gte,
  type BigNum,
  type GameState,
  type OutcomeEvent,
  type Sin,
  type DialOutcome,
} from '@panvitium/sim';
import {
  loadGame,
  saveGame,
  clearSave,
  writeSaveBlob,
  serializeSaveBlob,
  parseSaveBlob,
} from './persistence.js';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type Preferences,
} from './preferences.js';
import { resumeGame } from '../game/session.js';
import { faustoSubliminals } from '../game/subliminals.js';
import { CALL_IN_BY_ID, choiceAtPath } from '../menus/calls-in.data.js';
import {
  CURRENT_SCHEMA_VERSION,
  serializeGameState,
  type SaveBlob,
  type User,
} from '@panvitium/shared';
import {
  getCurrentUser as apiGetCurrentUser,
  pushSave,
  requestMagicLink,
  signOut as apiSignOut,
} from '../api/sync.js';
import { audio } from '../audio/audio.js';

/** How many recent temptations the Chthonic Logos's ledger keeps. */
export const LOGOS_LOG_CAP = 5;

/** How many recent Indagatio / Emptio outcomes the Indagatio menu's log keeps. */
export const SEARCH_LOG_CAP = 3;

/** The rites the Indagatio menu's log records. */
const SEARCH_LOG_ACTIONS: ReadonlySet<string> = new Set(['indagatio', 'emptio']);

/**
 * Where the Katabasis flow stands: `menu` while it is open (the Ledger or the descent), `anabasis`
 * once the player has risen (the lifetime is already committed; the ascent is playing over the new
 * one's room), or closed.
 */
export type KatabasisPhase = 'menu' | 'anabasis' | null;

/**
 * How the Katabasis flow was entered from the Altar Room, read once as the flow mounts: the altar
 * sigil's STATUS QUO opens the Ledger (pre-commit); its second press commits and falls into the
 * descent. The store holds null when the flow was not opened from the room, so a save reloaded
 * mid-descent resumes among the Princes.
 */
export type KatabasisEntry = 'ledger' | 'descent';

/**
 * A maleficium Emptio just brought home. `seq` is unique per acquisition (a transient counter, not
 * saved), so a second copy of the same relic still plays its own Unveiling.
 */
export interface ObtainedRelic {
  readonly id: string;
  readonly seq: number;
}

let nextObtainedSeq = 1;

/**
 * Queue each newly acquired maleficium for its Unveiling (unless the player has turned the pop-up
 * off in Settings); the last becomes the Loculi's focus either way.
 */
function obtainedPatch(
  queue: readonly ObtainedRelic[],
  ids: readonly string[],
  unveil: boolean,
): { unveilQueue?: ObtainedRelic[]; lastObtained?: ObtainedRelic } {
  if (ids.length === 0) return {};
  const fresh = ids.map((id) => ({ id, seq: nextObtainedSeq++ }));
  const lastObtained = fresh[fresh.length - 1]!;
  return unveil ? { unveilQueue: [...queue, ...fresh], lastObtained } : { lastObtained };
}

/**
 * A subliminal plate waiting to flash. `seq` is unique per flash (a transient counter, not saved), so
 * the same plate queued twice still flashes twice.
 */
export interface SubliminalFlash {
  readonly src: string;
  readonly seq: number;
}

let nextSubliminalSeq = 1;

/** Append plates to the subliminal queue (an empty patch when there are none). */
function subliminalPatch(
  queue: readonly SubliminalFlash[],
  srcs: readonly string[],
): { subliminalQueue?: SubliminalFlash[] } {
  if (srcs.length === 0) return {};
  return {
    subliminalQueue: [...queue, ...srcs.map((src) => ({ src, seq: nextSubliminalSeq++ }))],
  };
}

/** The transient obtain channels, cleared whenever another game (or lifetime) takes the screen. */
const NO_OBTAINED = { unveilQueue: [] as ObtainedRelic[], lastObtained: null };

interface GameStore {
  state: GameState | null;
  saveVersion: number;
  deviceId: string;
  ready: boolean;
  /**
   * The last `LOGOS_LOG_CAP` Logos outcomes, newest first, for the scroll's ledger (transient; not
   * persisted).
   */
  logosLog: OutcomeEvent[];
  /**
   * The last `SEARCH_LOG_CAP` Indagatio and Emptio outcomes, newest first, for the Indagatio menu's
   * log (transient; not persisted). Kept apart from `logosLog` because a looping Suggestion (1 s)
   * would push a 30-minute search out long before the next one lands.
   */
  searchLog: OutcomeEvent[];
  /** The id of the most recently unlocked achievement (03 §7), for a toast; null when dismissed. */
  achievementToast: string | null;
  /**
   * Maleficia Emptio has brought home, awaiting their Unveiling pop-up, oldest first (transient).
   * Filled only from live tick outcomes, so a load or a Katabasis carry-over never plays one, and
   * only while the pop-up is on (`preferences.showUnveiling`).
   */
  unveilQueue: ObtainedRelic[];
  /**
   * The newest maleficium Emptio brought home, pop-up or not: the Loculi opens on it, then forgets
   * it on close (transient).
   */
  lastObtained: ObtainedRelic | null;
  /**
   * Subliminal plates waiting to flash over the whole screen, oldest first (transient). Fausto's are
   * queued by the tick that earns one of his letters; the random ones by App's scheduler.
   */
  subliminalQueue: SubliminalFlash[];
  /** A transient message for a refused action (e.g. "not enough gold"), or null. */
  notice: string | null;
  /**
   * True while the empty-handed warning plays over the whole screen (transient): the altar sigil
   * was committed with no souls in hand, before any descent this playthrough. Cleared when the
   * warning's sequence ends (`endEmptyHandedWarning`).
   */
  emptyHandedWarning: boolean;
  /**
   * True while the first-descent cinematic plays over the whole screen (transient): the
   * playthrough's first commit that truly descends. Its hand-off begins the descent
   * (`beginKatabasis`); it is cleared when the cinematic ends (`endFirstDescent`).
   */
  firstDescentPlaying: boolean;
  /** Which Katabasis screen is open (null = none). */
  katabasisPhase: KatabasisPhase;
  /** How the open flow was entered from the Altar Room (transient; null = not from the room). */
  katabasisEntry: KatabasisEntry | null;
  /**
   * True on launch — the title menu is showing and the sim is frozen behind it until the player
   * picks Continue (or starts a New Game). Set false by `dismissTitle`; never re-shown in-session.
   */
  titleOpen: boolean;
  /** True when the Settings overlay is open (gear button or the title menu's Settings entry). */
  settingsOpen: boolean;
  /**
   * This device's Settings switches, read from localStorage on `init` (not part of the save, so a
   * hard reset, an import or a cloud save leaves them alone).
   */
  preferences: Preferences;
  /** Load (or start) the game. Idempotent. */
  init: () => void;
  /** Advance the sim by `deltaSeconds`, folding its outcomes into the logs and the Unveilings. */
  advance: (deltaSeconds: number) => void;
  /** Begin an Opera action (pays its cost and queues it), or set a notice if it can't start. */
  act: (actionId: string, target?: string) => void;
  /**
   * Turn auto-repeat on or off for a player rite (02 §3) — once on, the tick keeps a cycle of it
   * running in the player's slot until toggled off. Enabling is mutually exclusive among player-slot
   * rites and starts the first cycle immediately. A no-op if the rite isn't auto-repeatable yet.
   */
  toggleAutoRepeat: (actionId: string, on: boolean) => void;
  /**
   * Activate a single-use maleficium from the owned inventory (Hand of Glory, Defixio). Consumes one
   * copy and applies its effect via the sim's `activateMaleficium`. Sets a notice on failure (none
   * owned, or a defixio already at work). Like `act`, it relies on the debounced autosave (ADR-006).
   */
  activateMaleficium: (id: string) => void;
  /**
   * Adjust the default Indagatio investment (03 §2.5): Invest raises the percentage of gold every
   * Search pours into itself by 2 points (capped at 100%), Divest lowers it by 1 point. No gold moves
   * until a Search is cast, which spends that share of the gold then held (Indagatio efficiency
   * alone). Each sets a notice on failure (already at 100%, or nothing invested).
   */
  investIndagatio: () => void;
  divestIndagatio: () => void;
  /**
   * Place liquid gold with the counting house (the Depraedatio reserve), instant and floored at the
   * spend boundary; the first deposit opens the account. Sets a notice on failure (not enough gold,
   * the Astiwihad freeze).
   */
  depositThesaurus: (amount: BigNum | number) => void;
  /**
   * Reclaim from the reserve: the full amount leaves the reserve, only the post-charge remainder
   * returns to liquid gold. The UI states the forfeit before confirming; this just executes it.
   * Sets a notice on failure (an Annuity bars it, too little in reserve, the freeze).
   */
  withdrawThesaurus: (amount: BigNum | number) => void;
  /**
   * Choose a Depraedatio contract (free; one per relationship tier; final for the lifetime). Sets a
   * notice on failure (tier not held, the tier already has a contract, the Astiwihad freeze).
   */
  signSyngrapha: (id: string) => void;
  /**
   * Store a maleficium in the private item safe (Custody VIP), or take it back out; storing another
   * replaces the first. Sets a notice on failure (safe not open, item not owned).
   */
  toggleSafeItem: (id: string) => void;
  /**
   * Assign one idle acolyte to a delegatable action (02 §10). Notice on failure (e.g. all
   * acolytes busy, or the action is not delegatable yet — Indagatio only in this slice).
   */
  assignAcolyte: (actionId: string) => void;
  /** Remove one acolyte from a delegated action (LIFO — most-recently-assigned first). */
  unassignAcolyte: (actionId: string) => void;
  /** Toggle the Desidia time-acceleration on/off (ADR-033). */
  toggleDesidia: () => void;
  /**
   * Summon an invocation (02 §7, 03 §2.4). Pays the soul cost and increments the active count.
   * Notice on failure (gates unmet, at cap, not enough souls). Returns whether the summon took.
   */
  summon: (invocationId: string) => boolean;
  /** Dispel one active invocation of the given id. */
  banish: (invocationId: string) => void;
  /**
   * Record that the one-time Doppelgänger jumpscare has fired (presentation bookkeeping). Sets the
   * permanent `flagDoppelgaengerSeen` so the scare never re-arms, and persists so it survives a reload.
   */
  markDoppelgaengerSeen: () => void;
  /**
   * The altar sigil's second press, before the descent: when the player holds no souls, has never
   * descended this playthrough, and the warning has never played, record the permanent `emptyHandedWarned` (persisted
   * at once, so a reload mid-warning cannot replay it), raise `emptyHandedWarning` and return true;
   * the caller must then NOT descend. Otherwise a no-op returning false: descend as usual.
   */
  warnEmptyHanded: () => boolean;
  /** The empty-handed warning has played out: drop the overlay (back in the Altar Room). */
  endEmptyHandedWarning: () => void;
  /**
   * The altar sigil's second press, once the empty-handed warning has let it through: when the
   * playthrough has never seen the first-descent cinematic, record the permanent `firstDescentSeen`
   * at the commit (persisted at once, so a reload mid-cinematic cannot replay it), raise
   * `firstDescentPlaying` and return true; the caller must then NOT descend yet, as the cinematic's
   * hand-off does. Otherwise a no-op returning false: descend as usual.
   */
  playFirstDescent: () => boolean;
  /** The first-descent cinematic has lifted off the Exstinctio transit: drop the overlay. */
  endFirstDescent: () => void;
  /**
   * Open the Status Quo Ledger without committing — no teardown and no freeze: the lifetime keeps
   * ticking behind it, since the soul is not yet under. The altar sigil's STATUS QUO routes here;
   * the Ledger's way back (`closeKatabasis`) returns to the Altar Room. Safe to cancel: nothing in
   * the lifetime has been torn down.
   */
  openKatabasis: () => void;
  /**
   * Commit to the descent (the altar sigil's second press): tear down the lifetime's productive
   * systems (the account, actions, invocations — 02 §6), open the flow on the descent
   * transition, and freeze ticking while the player allocates. Sigil bindings persist; the
   * carry-over roll + lifetime reset happen on the rise (`confirmKatabasis`).
   */
  beginKatabasis: () => void;
  /** Offer Devotion souls to a Prince — permanent (02 §6). Any amount; clamped to the pool. */
  offer: (sin: Sin, amount: BigNum | number) => void;
  /**
   * Bind a sigil to an absolute target soul count (recoverable, 02 §5). The delta moves to/from the
   * unspent pool; clamped to (current binding + pool). Binding 0 clears it.
   */
  bind: (sigilId: number, targetAmount: BigNum | number) => void;
  /** Unbind a sigil entirely, returning its souls to the pool. */
  unbind: (sigilId: number) => void;
  /** Lock `delta` more souls onto a sigil (relative; clamped to the available pool). */
  bindMore: (sigilId: number, delta: BigNum | number) => void;
  /** Release `delta` souls from a sigil back to the pool (relative; clamped to what is bound). */
  bindLess: (sigilId: number, delta: BigNum | number) => void;
  /** Unbind every sigil at once, returning all bound souls to the pool. */
  unbindAll: () => void;
  /**
   * Offer souls to the Eternal Sin (03 §8). No-op until every Cardinal Sin is maxed. Crossing the
   * reveal threshold names Semet (derived, `eternalSinRevealed`); no screen of its own (ADR-040).
   */
  offerEternal: (amount: BigNum | number) => void;
  /**
   * Rise: the Katabasis ends here. Resets the lifetime, saves it, and hands over to the Anabasis
   * (phase `anabasis`), which plays over the new lifetime's room. The live tick waits for the landing.
   */
  confirmKatabasis: () => void;
  /** The Anabasis has played: close the flow on the room and let the new lifetime run from now. */
  landAnabasis: () => void;
  /** Close the Katabasis menu without descending. */
  closeKatabasis: () => void;
  /** Persist the current state to localStorage, bumping the save version. */
  persist: () => void;
  /** Retire the Unveiling that has finished (a no-op unless `seq` is the one at the head). */
  dismissUnveiling: (seq: number) => void;
  /** Forget the last-obtained focus (the Loculi has closed). */
  clearLastObtained: () => void;
  /** Queue a subliminal plate to flash (the random scheduler's entry point). */
  flashSubliminal: (src: string) => void;
  /** Retire the subliminal that has finished (a no-op unless `seq` is the one at the head). */
  dismissSubliminal: (seq: number) => void;
  /** Clear the achievement toast. */
  dismissAchievementToast: () => void;
  /** Clear the active notice. */
  dismissNotice: () => void;
  /** Wipe the save and start a fresh game. */
  hardReset: () => void;
  /** Dismiss the launch title menu (the time it was open is frozen, not paid out). */
  dismissTitle: () => void;
  /** The game's end (the seal of Semet): wipe the save, start fresh, and raise the title menu. */
  returnToTitle: () => void;
  /** Open the Settings overlay (from the gear or the title menu). */
  openSettings: () => void;
  /** Close the Settings overlay. */
  closeSettings: () => void;
  /**
   * Turn the Unveiling pop-up on or off, remembered on this device. Turning it off also drops any
   * Unveiling still waiting (or playing), so none surfaces later; the Loculi still opens on the
   * newest relic either way.
   */
  setShowUnveiling: (on: boolean) => void;
  /** Set the volume of all music (0 to 100), remembered on this device. */
  setMusicVolume: (volume: number) => void;
  /** Mark one inbox email read (Phase 5.2). Relies on the debounced autosave. */
  markEmailRead: (id: string) => void;
  /** Mark every unread inbox email read. */
  markAllEmailsRead: () => void;
  /**
   * Record the player's chosen reply to an email (persisted), running the reply-effect hook. The hook
   * is an empty extension point today, so this only stores the choice and shows the reply.
   */
  answerEmail: (id: string, replyIdx: number) => void;
  /** Delete an email (a hide-flag; the entry is kept so it can't re-trigger). */
  deleteEmail: (id: string) => void;
  /**
   * Apply a chosen incoming-call option's effects (docs/PANVITIUM-CALLS-IN.md). Looks up the option
   * the catalogue `path` names (its index at each beat of the call, e.g. `[0, 0]` for the first
   * option of the beat the first pick led to) and applies its effects via the sim's
   * `applyCallEffects`: timed buffs append to `lifetime.callBuffs`, one-shot effects (gold cost,
   * reprobate cull/loss, permanent maxInfluence, a story flag) apply at once. A no-op for an unknown
   * call/path or an option with no effects. Relies on the debounced autosave (ADR-006), like `act` /
   * `summon`, except a story flag, which persists at once.
   */
  answerCall: (callId: string, path: readonly number[]) => void;
  /**
   * Record that the player picked up the incoming call `callId` (docs/PANVITIUM-CALLS-IN.md
   * "Once-only"). Appends it to the permanent `callsAnswered` list, so an answered once-only call
   * (lore, easter egg) never rings again, and persists at once so a reload cannot replay it.
   * Idempotent.
   */
  markCallAnswered: (callId: string) => void;
  /**
   * Dial a number on the Studio phone (docs/PANVITIUM-CALLS-OUT.md) and return how it resolves, for
   * the dialer's toast or the call stage. A number that connects records its call in the permanent
   * `callsPlaced` list (the sim's `dialNumber`), persisted at once like an answered call, so a reload
   * can neither replay a one-shot line nor lose what the call set in motion. With no game loaded the
   * code is only classified.
   */
  dial: (code: string) => DialOutcome;
  /** Serialize the current game to a portable save string, or null if no game is loaded. */
  exportSave: () => string | null;
  /** Replace the current game with a pasted save string. Returns false if it isn't a valid save. */
  importSave: (text: string) => boolean;

  // ── Cloud save sync (ADR-009 + ADR-010) ────────────────────────────────────
  /** The current signed-in user, or null when signed out. Populated by `refreshUser`. */
  user: User | null;
  /** True once the initial `refreshUser` has resolved (we know whether the user is signed in). */
  authReady: boolean;
  /** Coarse status of the most recent cloud-sync attempt. */
  syncStatus: 'idle' | 'syncing' | 'ok' | 'error';
  /** Last sync error message (network, server, malformed), or null. */
  syncError: string | null;
  /** Logical clock of the last accepted server push, or null if not yet synced. */
  lastSyncedAt: number | null;
  /** When set, the conflict-chooser modal (ADR-010) is open. */
  pendingConflict: { local: SaveBlob; server: SaveBlob } | null;
  /** Ask the server who we are; sets `user` and `authReady`. Idempotent. */
  refreshUser: () => Promise<void>;
  /** Email magic-link sign-in (ADR-009). The user clicks the link to complete; we just request it. */
  signIn: (email: string) => Promise<void>;
  /** End the session; clears `user`. */
  signOut: () => Promise<void>;
  /**
   * Push the current state to the server (ADR-010). No-op when signed out. On `conflict`, opens
   * the chooser. Used internally by `persist` and surfaced as a manual "Sync now" button too.
   */
  syncToServer: () => Promise<void>;
  /**
   * Resolve an open conflict by choosing the local save (force-promote it past the server's
   * version) or the server save (replace local state with it, then bounce the loop).
   */
  resolveConflict: (choice: 'local' | 'server') => Promise<void>;
  /** Clear the last sync error from the UI. */
  dismissSyncError: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  state: null,
  saveVersion: 0,
  deviceId: '',
  ready: false,
  logosLog: [],
  searchLog: [],
  ...NO_OBTAINED,
  subliminalQueue: [],
  notice: null,
  achievementToast: null,
  emptyHandedWarning: false,
  firstDescentPlaying: false,
  katabasisPhase: null,
  katabasisEntry: null,
  titleOpen: true,
  settingsOpen: false,
  preferences: DEFAULT_PREFERENCES,
  user: null,
  authReady: false,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
  pendingConflict: null,

  init: () => {
    if (get().ready) return;
    const loaded = loadGame(Date.now());
    // A save written mid-descent (inKatabasis) reloads frozen; resume the allocation menu so the
    // player picks up where they left off rather than landing in a torn-down lifetime.
    const phasePatch = loaded.state.inKatabasis === true ? { katabasisPhase: 'menu' as const } : {};
    set({
      ...loaded,
      ...phasePatch,
      katabasisEntry: null,
      preferences: loadPreferences(),
      ready: true,
    });
  },

  advance: (deltaSeconds) => {
    const current = get().state;
    if (!current) return;
    // Screens that suspend the LIVE tick. The Status Quo Ledger (pre-commit, inKatabasis === false)
    // is NOT suspended: the soul is not yet under, so the lifetime ticks on online behind it.
    // The committed descent (inKatabasis === true) and the launch title menu suspend the tick —
    // nothing accrues while they are open (the world does not advance offline either, so lingering
    // costs the player nothing and gains nothing). We skip the sim so nothing
    // accrues (no suicides, no interest, no soul minting); the RAF accumulator drains harmlessly
    // through these no-op calls, so there is no catch-up burst when the screen closes.
    const phase = get().katabasisPhase;
    // So does the Anabasis: the new lifetime is committed, but it starts when the player lands in it.
    const suspended =
      (phase === 'menu' && current.inKatabasis === true) || phase === 'anabasis' || get().titleOpen;
    if (suspended) return;
    const { state, events, notices, achievementsUnlocked, emailsDelivered, emailsTriggered } = tick(
      current,
      deltaSeconds,
    );
    // Fausto Cescru #5's delivery knocks at the door (05 / ADR-014); other mail arrives silently.
    if (emailsDelivered.includes('fausto-5')) audio.play('email-knock');
    // Earning one of Fausto's letters flashes its plate at once, before the letter itself arrives.
    const faustoPatch = subliminalPatch(get().subliminalQueue, faustoSubliminals(emailsTriggered));
    // A system notice from this tick (an invocation dispelled for unpaid upkeep, Aurevora's
    // departure) surfaces as the transient notice. Latest wins if several fired.
    const noticePatch = notices.length > 0 ? { notice: notices[notices.length - 1]! } : {};
    // A newly-unlocked achievement raises a toast (latest wins if several fired this tick).
    const achievementPatch =
      achievementsUnlocked.length > 0
        ? { achievementToast: achievementsUnlocked[achievementsUnlocked.length - 1]! }
        : {};
    if (events.length === 0) {
      set({ state, ...noticePatch, ...achievementPatch, ...faustoPatch });
      return;
    }
    set((s) => {
      // Both logs record the player's own actions: acolyte outcomes are tagged with a source and
      // excluded here (they have their own surface, the Analytics Actions tab). PI's automatic
      // asset tracing is the player's own account at work, so its Indagatio shows.
      const playerEvents = events.filter(
        (e) => e.source === undefined || e.source === 'player' || e.source === 'tracing',
      );
      // The Chthonic Logos's ledger keeps only the Logos rites.
      const logosEvents = playerEvents.filter((e) => ACTIONS[e.actionId]?.category === 'logos');
      const logosLog =
        logosEvents.length > 0
          ? [...logosEvents].reverse().concat(s.logosLog).slice(0, LOGOS_LOG_CAP)
          : s.logosLog;
      // The Indagatio menu's log keeps only its own two rites.
      const searchEvents = playerEvents.filter((e) => SEARCH_LOG_ACTIONS.has(e.actionId));
      const searchLog =
        searchEvents.length > 0
          ? [...searchEvents].reverse().concat(s.searchLog).slice(0, SEARCH_LOG_CAP)
          : s.searchLog;
      // An Emptio purchase that completed brings its maleficium home: queue its Unveiling (if on).
      const acquired = events.flatMap((e) => e.maleficiaAcquired ?? []);
      return {
        state,
        logosLog,
        searchLog,
        ...obtainedPatch(s.unveilQueue, acquired, s.preferences.showUnveiling),
        ...noticePatch,
        ...achievementPatch,
        ...faustoPatch,
      };
    });
  },

  act: (actionId, target) => {
    const current = get().state;
    if (!current) return;
    const result = startAction(current, actionId, target === undefined ? {} : { target });
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },
  toggleAutoRepeat: (actionId, on) => {
    const current = get().state;
    if (!current) return;
    set({ state: setAutoRepeat(current, actionId, on), notice: null });
  },
  activateMaleficium: (id) => {
    const current = get().state;
    if (!current) return;
    const result = activateMaleficiumSim(current, id);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  investIndagatio: () => {
    const current = get().state;
    if (!current) return;
    const result = investIndagatioSim(current);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  divestIndagatio: () => {
    const current = get().state;
    if (!current) return;
    const result = divestIndagatioSim(current);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  depositThesaurus: (amount) => {
    const current = get().state;
    if (!current) return;
    const result = depositThesaurusSim(current, amount);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  withdrawThesaurus: (amount) => {
    const current = get().state;
    if (!current) return;
    const result = withdrawThesaurusSim(current, amount, computeModifiers(current));
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  signSyngrapha: (id) => {
    const current = get().state;
    if (!current) return;
    const result = signSyngraphaSim(current, id);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  toggleSafeItem: (id) => {
    const current = get().state;
    if (!current) return;
    const result = toggleSafeItemSim(current, id);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  assignAcolyte: (actionId) => {
    const current = get().state;
    if (!current) return;
    const result = assignAcolyteToAction(current, actionId);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  unassignAcolyte: (actionId) => {
    const current = get().state;
    if (!current) return;
    const result = unassignAcolyteFromAction(current, actionId);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  toggleDesidia: () => {
    const current = get().state;
    if (!current) return;
    set({ state: setDesidia(current, !(current.desidiaActive ?? false)), notice: null });
  },

  summon: (invocationId) => {
    const current = get().state;
    if (!current) return false;
    const result = invoke(current, invocationId);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
    return result.ok;
  },

  banish: (invocationId) => {
    const current = get().state;
    if (!current) return;
    const result = dispel(current, invocationId);
    if (result.ok) set({ state: result.state, notice: null });
    else set({ notice: result.reason });
  },

  markDoppelgaengerSeen: () => {
    const current = get().state;
    if (!current || current.flagDoppelgaengerSeen === true) return;
    set({ state: markDoppelgaengerSeenSim(current) });
    // Persist immediately so the one-time scare can never replay after a reload (the flag is permanent).
    get().persist();
  },

  warnEmptyHanded: () => {
    const current = get().state;
    if (!current || !emptyHandedWarningDue(current)) return false;
    set({ state: markEmptyHandedWarned(current), emptyHandedWarning: true });
    get().persist();
    return true;
  },
  endEmptyHandedWarning: () => set({ emptyHandedWarning: false }),

  playFirstDescent: () => {
    const current = get().state;
    if (!current || !firstDescentDue(current)) return false;
    set({ state: markFirstDescentSeen(current), firstDescentPlaying: true });
    get().persist();
    return true;
  },
  endFirstDescent: () => set({ firstDescentPlaying: false }),

  beginKatabasis: () => {
    const current = get().state;
    if (!current) return;
    // Entering Katabasis tears down the lifetime's productive systems immediately (Mercatūs,
    // toggles, actions, invocations — 02 §6). Sigil bindings PERSIST across the descent: bound souls
    // stay bound and must be released manually (the "unbind all" control or each seal's release).
    // The store then freezes ticking (see `advance`) so nothing accrues while the player allocates.
    // The carry-over rolls + lifetime reset happen at `confirmKatabasis`.
    set({
      state: enterKatabasis(current),
      katabasisPhase: 'menu',
      katabasisEntry: 'descent',
      notice: null,
    });
  },

  offer: (sin, amount) => {
    const current = get().state;
    if (!current) return;
    // Offer any amount; offerDevotion floors and clamps to the available pool. Levels are reached
    // naturally as cumulative Devotion crosses each 180^X threshold (the continuous skill curve).
    set({ state: offerDevotion(current, sin, amount), notice: null });
  },

  bind: (sigilId, targetAmount) => {
    const current = get().state;
    if (!current) return;
    set({ state: bindSigilSim(current, sigilId, targetAmount), notice: null });
  },

  unbind: (sigilId) => {
    const current = get().state;
    if (!current) return;
    set({ state: bindSigilSim(current, sigilId, 0), notice: null });
  },

  bindMore: (sigilId, delta) => {
    const current = get().state;
    if (!current) return;
    const bound = current.sigilBindings[sigilId] ?? bn(0);
    const d = typeof delta === 'number' ? bn(delta) : delta;
    // bindSigil clamps the absolute target to (bound + pool), so over-asking simply pours in all.
    set({ state: bindSigilSim(current, sigilId, add(bound, d)), notice: null });
  },

  bindLess: (sigilId, delta) => {
    const current = get().state;
    if (!current) return;
    const bound = current.sigilBindings[sigilId] ?? bn(0);
    const d = typeof delta === 'number' ? bn(delta) : delta;
    const target = gte(bound, d) ? sub(bound, d) : bn(0);
    set({ state: bindSigilSim(current, sigilId, target), notice: null });
  },

  unbindAll: () => {
    const current = get().state;
    if (!current) return;
    set({ state: unbindAllSigils(current), notice: null });
  },

  offerEternal: (amount) => {
    const current = get().state;
    if (!current) return;
    set({ state: offerEternalSim(current, amount), notice: null });
  },

  confirmKatabasis: () => {
    const current = get().state;
    if (!current) return;
    // Rise the new lifetime's clock to wall-clock NOW (not the descent-frozen `lastTickAt`): the
    // committed descent was a freeze, so its duration is intentionally lost. The room beneath the
    // flow is the new lifetime's from here, so it is what the Anabasis brings the light back into.
    const { state } = commitKatabasis(current, Date.now());
    set({
      state,
      katabasisPhase: 'anabasis',
      katabasisEntry: null,
      logosLog: [],
      searchLog: [],
      ...NO_OBTAINED,
      notice: null,
    });
    get().persist();
  },
  landAnabasis: () => {
    const { state, katabasisPhase } = get();
    if (!state || katabasisPhase !== 'anabasis') return;
    // Straight back in the room (ADR-043): the live tick resumes from this clock on the next frame.
    set({
      state: { ...state, lastTickAt: Math.max(state.lastTickAt, Date.now()) },
      katabasisPhase: null,
    });
  },

  openKatabasis: () => set({ katabasisPhase: 'menu', katabasisEntry: 'ledger', notice: null }),
  closeKatabasis: () => set({ katabasisPhase: null, katabasisEntry: null, notice: null }),

  persist: () => {
    const { state, saveVersion, deviceId } = get();
    if (!state) return;
    const nextVersion = saveVersion + 1;
    saveGame(state, nextVersion, deviceId);
    set({ saveVersion: nextVersion });
    // Fire-and-forget cloud sync when signed in. Errors land in syncError / syncStatus rather than
    // throwing — local-first stays authoritative (ADR-006), the network round-trip is opportunistic.
    if (get().user !== null && get().pendingConflict === null) {
      void get().syncToServer();
    }
  },

  dismissUnveiling: (seq) =>
    set((s) => (s.unveilQueue[0]?.seq === seq ? { unveilQueue: s.unveilQueue.slice(1) } : s)),
  clearLastObtained: () => set({ lastObtained: null }),
  flashSubliminal: (src) => set((s) => subliminalPatch(s.subliminalQueue, [src])),
  dismissSubliminal: (seq) =>
    set((s) =>
      s.subliminalQueue[0]?.seq === seq ? { subliminalQueue: s.subliminalQueue.slice(1) } : s,
    ),
  dismissAchievementToast: () => set({ achievementToast: null }),
  dismissNotice: () => set({ notice: null }),

  hardReset: () => {
    clearSave();
    const loaded = loadGame(Date.now());
    set({
      ...loaded,
      ready: true,
      logosLog: [],
      searchLog: [],
      ...NO_OBTAINED,
      notice: null,
      emptyHandedWarning: false,
      firstDescentPlaying: false,
      katabasisPhase: null,
      katabasisEntry: null,
      settingsOpen: false,
    });
  },

  // The launch title menu suspends the live tick and the world is frozen while it is open:
  // `resumeGame` only reconciles `lastTickAt` to now (no progression), so the time on the title
  // screen is lost, not paid out. A New Game routes through here too, harmlessly.
  dismissTitle: () => {
    const current = get().state;
    set({
      titleOpen: false,
      ...(current ? { state: resumeGame(current, Date.now()) } : {}),
    });
  },
  returnToTitle: () => {
    get().hardReset();
    set({ titleOpen: true });
  },
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  setShowUnveiling: (on) => {
    const preferences = { ...get().preferences, showUnveiling: on };
    savePreferences(preferences);
    set(on ? { preferences } : { preferences, unveilQueue: [] });
  },
  setMusicVolume: (volume) => {
    const preferences = {
      ...get().preferences,
      musicVolume: Math.max(0, Math.min(100, volume)),
    };
    savePreferences(preferences);
    set({ preferences });
  },

  markEmailRead: (id) => {
    const s = get().state;
    if (s) set({ state: markEmailReadSim(s, id, Date.now()) });
  },

  markAllEmailsRead: () => {
    const s = get().state;
    if (s) set({ state: markAllEmailsReadSim(s, Date.now()) });
  },

  answerEmail: (id, replyIdx) => {
    const s = get().state;
    if (s) set({ state: answerEmailSim(s, id, replyIdx, Date.now()) });
  },

  deleteEmail: (id) => {
    const s = get().state;
    if (s) set({ state: deleteEmailSim(s, id) });
  },

  answerCall: (callId, path) => {
    const current = get().state;
    if (!current) return;
    const call = CALL_IN_BY_ID[callId];
    const effects = call ? choiceAtPath(call.choices, path)?.effects : undefined;
    // Unknown call/choice, or a decline / lore / easter-egg option (no effects) — nothing to apply.
    if (!effects || effects.length === 0) return;
    // Tag the timed buffs with this call, so the buffs HUD can name their source.
    set({ state: applyCallEffects(current, effects, callId), notice: null });
    // A story flag is a once-ever beat (its call is already recorded answered): persist it at once so
    // a reload inside the autosave window cannot lose it.
    if (effects.some((e) => e.kind === 'setFlag')) get().persist();
  },

  markCallAnswered: (callId) => {
    const current = get().state;
    if (!current) return;
    const next = markCallAnsweredSim(current, callId);
    if (next === current) return; // already recorded
    set({ state: next });
    // Persist immediately (like the Doppelgänger flag): the record is what keeps an answered once-only
    // call from ringing again, so it must not wait on the debounced autosave and be lost to a reload.
    get().persist();
  },

  dial: (code) => {
    const current = get().state;
    if (!current) return dialCode(code);
    const { state, outcome } = dialNumber(current, code);
    if (state !== current) {
      set({ state });
      get().persist();
    }
    return outcome;
  },

  exportSave: () => {
    const { state, saveVersion, deviceId } = get();
    if (!state) return null;
    return serializeSaveBlob(state, saveVersion, deviceId);
  },

  importSave: (text) => {
    let blob;
    try {
      blob = parseSaveBlob(text);
    } catch {
      return false;
    }
    // Mirror the conflict chooser's "adopt this blob" path: write it through, then re-init from disk
    // so the next load reconstructs the state (frozen, no progression) and resets transient UI.
    writeSaveBlob(blob);
    const loaded = loadGame(Date.now());
    set({
      ...loaded,
      ready: true,
      logosLog: [],
      searchLog: [],
      ...NO_OBTAINED,
      notice: null,
      katabasisPhase: loaded.state.inKatabasis === true ? ('menu' as const) : null,
      katabasisEntry: null,
    });
    return true;
  },

  // ── Cloud save sync (ADR-009 + ADR-010) ────────────────────────────────────
  refreshUser: async () => {
    const r = await apiGetCurrentUser();
    if (r.ok) set({ user: r.value, authReady: true });
    else set({ authReady: true, syncError: r.reason, syncStatus: 'error' });
  },

  signIn: async (email) => {
    const r = await requestMagicLink(email);
    if (!r.ok) set({ syncError: r.reason, syncStatus: 'error' });
    else set({ syncError: null });
    // The user clicks the link in their email/log; refreshUser is called on return.
  },

  signOut: async () => {
    const r = await apiSignOut();
    if (!r.ok) {
      set({ syncError: r.reason, syncStatus: 'error' });
      return;
    }
    set({ user: null, syncError: null, lastSyncedAt: null, pendingConflict: null });
  },

  syncToServer: async () => {
    const { state, saveVersion, deviceId, user } = get();
    if (!state) return;
    if (user === null) return; // signed out → local-only, no error
    set({ syncStatus: 'syncing', syncError: null });
    const blob: SaveBlob = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      saveVersion,
      lastTickAt: state.lastTickAt,
      deviceId,
      state: serializeGameState(state),
    };
    const r = await pushSave(blob);
    if (!r.ok) {
      set({ syncStatus: 'error', syncError: r.reason });
      return;
    }
    if (r.value.status === 'conflict') {
      set({
        syncStatus: 'idle',
        pendingConflict: { local: blob, server: r.value.serverSave },
      });
      return;
    }
    // Accepted — the server agrees on this saveVersion; record success.
    set({ syncStatus: 'ok', lastSyncedAt: state.lastTickAt });
  },

  resolveConflict: async (choice) => {
    const pending = get().pendingConflict;
    if (!pending) return;
    if (choice === 'server') {
      // Replace local with the server save and clear the chooser. The next reload (or hardReset's
      // loadGame) would pick up the new localStorage payload; for an immediate effect we write it
      // through and re-init from disk.
      writeSaveBlob(pending.server);
      const loaded = loadGame(Date.now());
      set({
        ...loaded,
        pendingConflict: null,
        logosLog: [],
        searchLog: [],
        ...NO_OBTAINED,
        notice: null,
        katabasisPhase: loaded.state.inKatabasis === true ? ('menu' as const) : null,
        katabasisEntry: null,
        syncStatus: 'ok',
        lastSyncedAt: loaded.state.lastTickAt,
      });
      return;
    }
    // 'local': force-promote local past the server. Bump saveVersion above the server's, write
    // through localStorage, and re-push.
    const forcedVersion = Math.max(get().saveVersion, pending.server.saveVersion) + 1;
    set({ saveVersion: forcedVersion, pendingConflict: null });
    const { state, deviceId } = get();
    if (!state) return;
    saveGame(state, forcedVersion, deviceId);
    await get().syncToServer();
  },

  dismissSyncError: () => set({ syncError: null, syncStatus: 'idle' }),
}));
