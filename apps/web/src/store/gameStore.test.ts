import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ACTIONS,
  bn,
  SINS,
  floor,
  sinLevel,
  ETERNAL_SIN_THRESHOLD,
  eternalSinRevealed,
  computeModifiers,
  type GameState,
} from '@panvitium/sim';
import { LOGOS_LOG_CAP, SEARCH_LOG_CAP, useGameStore } from './gameStore.js';
import { loadGame } from './persistence.js';
import { DEFAULT_PREFERENCES } from './preferences.js';
import { FAUSTO_SUBLIMINALS } from '../game/subliminals.js';

const store = (): ReturnType<typeof useGameStore.getState> => useGameStore.getState();

function patchGold(g: number): void {
  const s = store().state as GameState;
  useGameStore.setState({ state: { ...s, lifetime: { ...s.lifetime, gold: bn(g) } } });
}

function patchInfluence(v: number): void {
  const s = store().state as GameState;
  useGameStore.setState({ state: { ...s, lifetime: { ...s.lifetime, influence: bn(v) } } });
}

function patchSouls(v: number): void {
  const s = store().state as GameState;
  useGameStore.setState({ state: { ...s, souls: bn(v) } });
}

/** Set Ira's Devotion: each Ira level grants one acolyte (ADR-042). */
function patchIraDevotion(v: number): void {
  const s = store().state as GameState;
  useGameStore.setState({ state: { ...s, devotion: { ...s.devotion, ira: bn(v) } } });
}

beforeEach(() => {
  localStorage.clear();
  useGameStore.setState({
    state: null,
    saveVersion: 0,
    deviceId: '',
    ready: false,
    logosLog: [],
    searchLog: [],
    unveilQueue: [],
    lastObtained: null,
    subliminalQueue: [],
    notice: null,
    emptyHandedWarning: false,
    firstDescentPlaying: false,
    katabasisPhase: null,
    titleOpen: false,
  });
  store().init();
});

describe('gameStore — action wiring', () => {
  it('starts a fresh game on init with empty logs', () => {
    expect(store().ready).toBe(true);
    expect(store().state).not.toBeNull();
    expect(store().logosLog).toHaveLength(0);
    expect(store().searchLog).toHaveLength(0);
  });

  it('queues an affordable action and clears any notice', () => {
    patchInfluence(50);
    store().act('suggestion');
    expect(store().state?.lifetime.actionQueue).toHaveLength(1);
    expect(store().notice).toBeNull();
  });

  it('refuses a second action while one is underway (one player action at a time)', () => {
    patchInfluence(50);
    store().act('suggestion');
    expect(store().state?.lifetime.actionQueue).toHaveLength(1);
    store().act('suggestion'); // a rite is already underway
    expect(store().state?.lifetime.actionQueue).toHaveLength(1);
    expect(store().notice).toBeTruthy();
  });

  it('refuses an unaffordable action with a notice and no queue', () => {
    store().act('suggestion'); // fresh game has no influence
    expect(store().state?.lifetime.actionQueue ?? []).toHaveLength(0);
    expect(store().notice).toBeTruthy();
  });

  it('refuses a retired Decimatio rite with a notice and no queue (ADR-038)', () => {
    patchGold(1_000_000);
    store().act('caedes');
    expect(store().state?.lifetime.actionQueue ?? []).toHaveLength(0);
    expect(store().notice).toMatch(/unknown action/);
  });

  it('dismisses a notice', () => {
    store().act('suggestion');
    expect(store().notice).toBeTruthy();
    store().dismissNotice();
    expect(store().notice).toBeNull();
  });
});

describe('gameStore — maleficia activation (5.1)', () => {
  it('uses a Hand of Glory: consumes one copy and starts the buff, clearing any notice', () => {
    const s = store().state as GameState;
    useGameStore.setState({
      state: { ...s, lifetime: { ...s.lifetime, maleficia: ['hand_of_glory'] } },
    });
    store().activateMaleficium('hand_of_glory');
    expect(store().state?.lifetime.maleficia).toHaveLength(0);
    expect(store().state?.lifetime.maleficiaBuffs.hand_of_glory ?? 0).toBeGreaterThan(0);
    expect(store().notice).toBeNull();
  });

  it('sets a notice and changes nothing when the item is not owned', () => {
    const before = store().state?.lifetime.maleficia.length ?? 0;
    store().activateMaleficium('hand_of_glory');
    expect(store().state?.lifetime.maleficia.length ?? 0).toBe(before);
    expect(store().notice).toBeTruthy();
  });
});

describe('gameStore — answering an incoming call', () => {
  it("applies the chosen option's timed buffs, tagged with the call they came from", () => {
    store().answerCall('social-platform', [0]); // influence regeneration ×2, reprobate generation ×0.5
    expect(store().state?.lifetime.callBuffs).toEqual([
      {
        field: 'influenceRegenRate',
        factor: 2,
        remainingSeconds: 3600,
        durationSec: 3600,
        sourceId: 'social-platform',
      },
      {
        field: 'reprobateGenMul',
        factor: 0.5,
        remainingSeconds: 3600,
        durationSec: 3600,
        sourceId: 'social-platform',
      },
    ]);
  });

  it('adds nothing for a decline', () => {
    store().answerCall('social-platform', [2]); // "Let it go"
    expect(store().state?.lifetime.callBuffs).toEqual([]);
  });

  it('sets the story flag on [IMPERIUM] (not on naming Clare) and persists it at once', () => {
    store().answerCall('the-ward', [0]); // Memento Claram, Aemili: no effect of its own
    expect(store().state?.flagMarenDead).toBeUndefined();
    store().answerCall('the-ward', [0, 0]); // [IMPERIUM]
    expect(store().state?.flagMarenDead).toBe(true);
    useGameStore.setState({ ready: false });
    store().init();
    expect(store().state?.flagMarenDead).toBe(true);
  });
});

describe('gameStore — dialling out', () => {
  it('connects the rectory once, records the call (persisted), then rings out', () => {
    expect(store().dial('982079')).toEqual({
      kind: 'call',
      code: '982079',
      callId: 'the-rectory',
    });
    expect(store().state?.callsPlaced).toEqual(['the-rectory']);
    useGameStore.setState({ ready: false });
    store().init();
    expect(store().state?.callsPlaced).toEqual(['the-rectory']);
    expect(store().dial('982079')).toEqual({ kind: 'info', code: '982079' });
  });

  it('leaves the game untouched for a plain or unknown code', () => {
    const before = store().state;
    expect(store().dial('666')).toEqual({ kind: 'error', code: '666' });
    expect(store().dial('1234')).toEqual({ kind: 'error' });
    expect(store().state).toBe(before);
  });
});

describe('gameStore — the Unveiling queue (maleficia brought home)', () => {
  /**
   * Buy one Witch Bottle through a real Emptio (its base time) from a fixed RNG seed, then return whether it
   * came home. The tier draw is seeded, so each seed's outcome is deterministic.
   */
  function purchase(seed: number): boolean {
    const s = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s,
        rngState: seed,
        lifetime: {
          ...s.lifetime,
          gold: bn(10_000),
          emptioList: ['witch_bottle'],
          maleficiaPrices: {},
        },
      },
    });
    const owned = (store().state as GameState).lifetime.maleficia.length;
    store().act('emptio', 'witch_bottle');
    expect(store().notice).toBeNull();
    store().advance(ACTIONS.emptio!.baseTimeSeconds);
    expect(store().state?.lifetime.actionQueue).toHaveLength(0);
    return (store().state as GameState).lifetime.maleficia.length > owned;
  }

  it('queues each relic an Emptio brings home, and nothing for a failed purchase', () => {
    let homes = 0;
    let failures = 0;
    for (let seed = 1; seed <= 60 && (homes < 2 || failures < 1); seed += 1) {
      const before = store().unveilQueue.length;
      if (purchase(seed)) {
        homes += 1;
        expect(store().unveilQueue).toHaveLength(before + 1);
        expect(store().searchLog[0]?.maleficiaAcquired).toEqual(['witch_bottle']);
      } else {
        failures += 1;
        expect(store().unveilQueue).toHaveLength(before);
      }
    }
    expect(homes).toBeGreaterThanOrEqual(2);
    expect(failures).toBeGreaterThanOrEqual(1);
    const queue = store().unveilQueue;
    expect(queue).toHaveLength(homes);
    expect(queue.every((r) => r.id === 'witch_bottle')).toBe(true);
    // Every copy of the same relic plays its own Unveiling.
    expect(new Set(queue.map((r) => r.seq)).size).toBe(queue.length);
    expect(store().lastObtained).toEqual(queue[queue.length - 1]);
  });

  it('retires only the Unveiling at the head of the queue', () => {
    useGameStore.setState({
      unveilQueue: [
        { id: 'codex_gigas', seq: 101 },
        { id: 'witch_bottle', seq: 102 },
      ],
    });
    store().dismissUnveiling(102); // not the head: a stale dismissal changes nothing
    expect(store().unveilQueue.map((r) => r.seq)).toEqual([101, 102]);
    store().dismissUnveiling(101);
    expect(store().unveilQueue.map((r) => r.seq)).toEqual([102]);
  });

  it('forgets the Loculi focus on request', () => {
    useGameStore.setState({ lastObtained: { id: 'codex_gigas', seq: 7 } });
    store().clearLastObtained();
    expect(store().lastObtained).toBeNull();
  });

  it('plays the Unveiling by default', () => {
    expect(store().preferences.showUnveiling).toBe(true);
  });

  it('queues nothing while the Unveiling is off, yet the Loculi still opens on the newest relic', () => {
    /** Buy through seeds from `from` until a Witch Bottle comes home; the seed after it. */
    const bringHome = (from: number): number => {
      for (let seed = from; seed < from + 60; seed += 1) if (purchase(seed)) return seed + 1;
      throw new Error('no purchase came home');
    };
    store().setShowUnveiling(false);
    const next = bringHome(1);
    expect(store().unveilQueue).toHaveLength(0);
    expect(store().lastObtained?.id).toBe('witch_bottle');

    // Back on, the next relic plays again.
    store().setShowUnveiling(true);
    bringHome(next);
    expect(store().unveilQueue).toHaveLength(1);
    expect(store().unveilQueue[0]).toEqual(store().lastObtained);
  });

  it('drops the Unveilings still waiting when turned off, and replays none when turned back on', () => {
    useGameStore.setState({
      unveilQueue: [
        { id: 'codex_gigas', seq: 201 },
        { id: 'witch_bottle', seq: 202 },
      ],
      lastObtained: { id: 'witch_bottle', seq: 202 },
    });
    store().setShowUnveiling(false);
    expect(store().preferences.showUnveiling).toBe(false);
    expect(store().unveilQueue).toHaveLength(0);
    // The Loculi's focus is no pop-up: it stays.
    expect(store().lastObtained).toEqual({ id: 'witch_bottle', seq: 202 });

    store().setShowUnveiling(true);
    expect(store().preferences.showUnveiling).toBe(true);
    expect(store().unveilQueue).toHaveLength(0);
  });

  it('remembers the choice on this device, apart from the save', () => {
    store().setShowUnveiling(false);
    // A reload reads it back...
    useGameStore.setState({ ready: false, preferences: DEFAULT_PREFERENCES });
    store().init();
    expect(store().preferences.showUnveiling).toBe(false);
    // ...but it is no game state: the save does not carry it, and a hard reset leaves it be.
    expect(store().exportSave()).not.toContain('showUnveiling');
    store().hardReset();
    expect(store().preferences.showUnveiling).toBe(false);
  });

  it('never plays a relic across a new game or a rise from Katabasis', () => {
    const pending = {
      unveilQueue: [{ id: 'codex_gigas', seq: 9 }],
      lastObtained: { id: 'codex_gigas', seq: 9 },
    };
    useGameStore.setState(pending);
    store().hardReset();
    expect(store().unveilQueue).toHaveLength(0);
    expect(store().lastObtained).toBeNull();

    useGameStore.setState(pending);
    store().beginKatabasis();
    store().confirmKatabasis();
    expect(store().unveilQueue).toHaveLength(0);
    expect(store().lastObtained).toBeNull();
  });
});

describe('gameStore — subliminal plates', () => {
  it("flashes Fausto's plate on the tick his letter is earned, not when it arrives", () => {
    const s = store().state as GameState;
    // Father Stahl has written: Fausto's first letter follows.
    const inbox = [{ id: 'fr-stahl-1', receivedAt: 0, readAt: null, sentAt: s.calendar.at }];
    useGameStore.setState({ state: { ...s, lifetime: { ...s.lifetime, inbox } } });
    store().advance(0.1);
    expect(store().subliminalQueue.map((f) => f.src)).toEqual([FAUSTO_SUBLIMINALS['fausto-1']]);
    // Earned once: the following ticks (the letter still on its way) flash nothing more.
    store().advance(0.1);
    expect(store().subliminalQueue).toHaveLength(1);
    expect(store().state?.lifetime.inbox.some((e) => e.id === 'fausto-1')).toBe(false);
  });

  it('queues each flash with its own seq and retires only the head', () => {
    store().flashSubliminal('/a.png');
    store().flashSubliminal('/a.png');
    const [first, second] = store().subliminalQueue;
    expect(first?.seq).not.toBe(second?.seq);
    store().dismissSubliminal(second!.seq); // not the head: a stale dismissal changes nothing
    expect(store().subliminalQueue).toHaveLength(2);
    store().dismissSubliminal(first!.seq);
    expect(store().subliminalQueue).toEqual([second]);
  });
});

describe('gameStore — Logos log', () => {
  it('records a temptation when it resolves', () => {
    patchInfluence(50);
    store().act('suggestion');
    store().advance(10); // resolves the 1 s Suggestion
    expect(store().state?.lifetime.actionQueue).toHaveLength(0);
    expect(store().logosLog.length).toBeGreaterThanOrEqual(1);
    expect(store().logosLog[0]?.actionId).toBe('suggestion');
  });

  it('leaves out the other rites', () => {
    store().act('indagatio');
    store().advance(ACTIONS.indagatio!.baseTimeSeconds + 1);
    expect(store().searchLog).toHaveLength(1);
    expect(store().logosLog).toHaveLength(0);
  });

  it(`keeps only the last ${LOGOS_LOG_CAP}, newest first`, () => {
    for (let i = 0; i < LOGOS_LOG_CAP + 3; i++) {
      patchInfluence(50);
      store().act('suggestion');
      store().advance(10);
    }
    expect(store().logosLog).toHaveLength(LOGOS_LOG_CAP);
    expect(store().logosLog[0]?.actionId).toBe('suggestion');
  });
});

describe('gameStore — Indagatio search log', () => {
  /** Cast a Search and let it resolve. */
  function search(): void {
    store().act('indagatio');
    store().advance(ACTIONS.indagatio!.baseTimeSeconds + 1);
  }

  /** List a relic, fund it, and buy it through to the end of its Emptio. */
  function buy(): void {
    const s = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s,
        lifetime: { ...s.lifetime, gold: bn(10_000), emptioList: ['witch_bottle'] },
      },
    });
    store().act('emptio', 'witch_bottle');
    store().advance(ACTIONS.emptio!.baseTimeSeconds + 1);
  }

  it('records Indagatio and Emptio outcomes, and not the Logos rites', () => {
    patchInfluence(50);
    store().act('suggestion');
    store().advance(10);
    expect(store().logosLog[0]?.actionId).toBe('suggestion');
    expect(store().searchLog).toHaveLength(0);

    search();
    expect(store().searchLog.map((e) => e.actionId)).toEqual(['indagatio']);
    buy();
    expect(store().searchLog.map((e) => e.actionId)).toEqual(['emptio', 'indagatio']);
    expect(store().searchLog[0]?.target).toBe('witch_bottle');
  });

  it(`keeps only the last ${SEARCH_LOG_CAP}, newest first, however busy the Logos rites get`, () => {
    buy();
    for (let i = 0; i < SEARCH_LOG_CAP; i++) search();
    // The Emptio was the oldest of four: it has dropped off, leaving the three searches.
    expect(store().searchLog).toHaveLength(SEARCH_LOG_CAP);
    expect(store().searchLog.every((e) => e.actionId === 'indagatio')).toBe(true);

    // Looping Suggestions never flush the search log.
    for (let i = 0; i < LOGOS_LOG_CAP + 3; i++) {
      patchInfluence(50);
      store().act('suggestion');
      store().advance(10);
    }
    expect(store().searchLog).toHaveLength(SEARCH_LOG_CAP);
  });

  it('starts empty on a new game and on the rise from Katabasis', () => {
    search();
    expect(store().searchLog).toHaveLength(1);
    store().beginKatabasis();
    store().confirmKatabasis();
    expect(store().searchLog).toHaveLength(0);
    store().landAnabasis();

    search();
    expect(store().searchLog).toHaveLength(1);
    store().hardReset();
    expect(store().searchLog).toHaveLength(0);
  });
});

describe('gameStore — Katabasis', () => {
  it('beginKatabasis opens the menu on the descent', () => {
    store().beginKatabasis();
    expect(store().katabasisPhase).toBe('menu');
    // The altar sigil's commit: the flow opens on the Exstinctio transition, not among the Princes.
    expect(store().katabasisEntry).toBe('descent');
  });

  it('openKatabasis opens the Status Quo Ledger without committing — no teardown', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s0,
        lifetime: { ...s0.lifetime, hoard: bn(200) },
      },
    });
    store().openKatabasis();
    const st = store().state as GameState;
    expect(store().katabasisPhase).toBe('menu'); // the Ledger is showing…
    expect(store().katabasisEntry).toBe('ledger');
    expect(st.inKatabasis).not.toBe(true); // …but the lifetime is intact (nothing torn down)
    expect(st.lifetime.hoard.toNumber()).toBe(200);
    // Returning to the altar is a clean exit.
    store().closeKatabasis();
    expect(store().katabasisPhase).toBeNull();
    expect(store().katabasisEntry).toBeNull();
    expect((store().state as GameState).lifetime.hoard.toNumber()).toBe(200);
  });

  it('offers any amount (down to 1); levels are reached naturally at the threshold', () => {
    patchSouls(200);
    store().beginKatabasis();
    store().offer('gula', 1);
    let st = store().state as GameState;
    expect(st.devotion.gula.toString()).toBe('1');
    expect(sinLevel(st.devotion.gula)).toBe(0); // not a level yet, but skill rises
    expect(floor(st.souls).toNumber()).toBe(199);
    store().offer('gula', 179); // cumulative 180 → level 1 naturally
    st = store().state as GameState;
    expect(sinLevel(st.devotion.gula)).toBe(1);
    expect(floor(st.souls).toNumber()).toBe(20);
  });

  it('offering more than the pool clamps to what is available (Offer all)', () => {
    patchSouls(50);
    store().beginKatabasis();
    const all = (store().state as GameState).souls;
    store().offer('avaritia', all);
    const st = store().state as GameState;
    expect(st.devotion.avaritia.toString()).toBe('50');
    expect(floor(st.souls).toNumber()).toBe(0);
  });

  it('freezes the lifetime once the descent is committed — souls do not accrue down in Hell', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s0,
        lifetime: { ...s0.lifetime, reprobates: 5000 },
      },
    });
    store().beginKatabasis(); // commit → inKatabasis, the soul is under
    const soulsAtEntry = floor((store().state as GameState).souls).toNumber();
    store().advance(3600); // an hour of would-be suicides
    expect(floor((store().state as GameState).souls).toNumber()).toBe(soulsAtEntry);
  });

  it('keeps ticking on the Status Quo Ledger (pre-commit) — time only stops once the descent begins', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s0,
        lifetime: { ...s0.lifetime, reprobates: 5000 },
      },
    });
    store().openKatabasis(); // the Status Quo Ledger — no teardown, inKatabasis stays false
    expect((store().state as GameState).inKatabasis).not.toBe(true);
    const soulsAtEntry = floor((store().state as GameState).souls).toNumber();
    store().advance(3600); // an hour of suicides still lands — the soul is not yet under
    expect(floor((store().state as GameState).souls).toNumber()).toBeGreaterThan(soulsAtEntry);
  });

  it('entering Katabasis liquidates the hoard and dispels invocations immediately', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s0,
        lifetime: {
          ...s0.lifetime,
          hoard: bn(400),
          invocations: { imp: 1 },
        },
      },
    });
    const goldBefore = floor((store().state as GameState).lifetime.gold).toNumber();
    store().beginKatabasis();
    const st = store().state as GameState;
    expect(st.lifetime.hoard.toNumber()).toBe(0);
    expect(floor(st.lifetime.gold).toNumber()).toBe(goldBefore + 400); // full payout, no penalty
    expect(Object.keys(st.lifetime.invocations)).toHaveLength(0);
  });

  it('a reload mid-descent re-opens the allocation menu (frozen flag persisted)', () => {
    store().beginKatabasis();
    expect((store().state as GameState).inKatabasis).toBe(true);
    store().persist(); // write the frozen save to localStorage
    // Simulate a reload: forget we are ready and which screen was open, then re-init from the save.
    useGameStore.setState({ ready: false, katabasisPhase: null });
    store().init();
    expect(store().katabasisPhase).toBe('menu');
    expect((store().state as GameState).inKatabasis).toBe(true);
    // Not a fresh commit: the flow resumes among the Princes rather than replaying the descent.
    expect(store().katabasisEntry).toBeNull();
  });
});

describe('gameStore — title & descent are frozen (no offline progression, ADR-032)', () => {
  it('dismissTitle freezes the title-open time: no gains, clock reconciled to now', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      titleOpen: true,
      state: {
        ...s0,
        lastTickAt: Date.now() - 3600_000, // the title sat open for ~an hour
        lifetime: { ...s0.lifetime, reprobates: 50_000 },
      },
    });
    const soulsBefore = floor((store().state as GameState).souls).toNumber();
    store().dismissTitle();
    expect(store().titleOpen).toBe(false);
    const after = store().state as GameState;
    // The hour was frozen — no offline progression, so souls are unchanged.
    expect(floor(after.souls).toNumber()).toBe(soulsBefore);
    // …and the clock is reconciled to ~now, so the live loop resumes cleanly from here.
    expect(Math.abs(after.lastTickAt - Date.now())).toBeLessThan(5000);
  });

  it('returnToTitle (the end) wipes the save and raises the title over a fresh game', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s0,
        souls: bn(5000),
        eternalDevotion: bn(ETERNAL_SIN_THRESHOLD),
        katabasisCount: 7,
      },
    });
    store().persist();
    expect(localStorage.getItem('panvitium:save')).not.toBeNull();
    store().returnToTitle();
    expect(store().titleOpen).toBe(true);
    const fresh = store().state as GameState;
    expect(fresh.katabasisCount).toBe(0);
    expect(floor(fresh.souls).toNumber()).toBe(0);
    expect(floor(fresh.eternalDevotion).toNumber()).toBe(0);
    // The title holds the new game frozen until Continue, like the launch title.
    const lastTick = fresh.lastTickAt;
    store().advance(60);
    expect((store().state as GameState).lastTickAt).toBe(lastTick);
  });

  it('the committed descent is frozen, and the rise lands straight back in the room', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_700_000_000_000);
      const t0 = Date.now();
      const s0 = store().state as GameState;
      useGameStore.setState({
        state: { ...s0, lastTickAt: t0, lifetime: { ...s0.lifetime, reprobates: 100_000 } },
      });
      store().beginKatabasis(); // down among the Princes — inKatabasis, the soul is under
      vi.setSystemTime(t0 + 1800_000); // 30 minutes spent allocating in Hell
      const soulsAtRise = floor((store().state as GameState).souls).toNumber();
      store().confirmKatabasis(); // rise: the descent's 30 min mint nothing (freeze)
      expect(floor((store().state as GameState).souls).toNumber()).toBe(soulsAtRise);
      // The Katabasis ends at the rise: the lifetime is reset and saved before the Anabasis plays.
      expect(store().katabasisPhase).toBe('anabasis');
      expect(store().katabasisEntry).toBeNull(); // the descent's entry is spent
      const committed = store().state as GameState;
      expect(committed.inKatabasis).not.toBe(true);
      expect(committed.katabasisCount).toBe(1);
      expect(committed.lastTickAt).toBe(t0 + 1800_000);
      expect(loadGame(Date.now()).state.katabasisCount).toBe(1);
      // The new lifetime waits for the landing: nothing ticks behind the Anabasis.
      store().advance(1);
      expect(store().state).toBe(committed);
      vi.setSystemTime(t0 + 1805_000);
      store().landAnabasis();
      // No recap screen (ADR-043): the flow closes and the new lifetime's clock stands at now.
      expect(store().katabasisPhase).toBeNull();
      const risen = store().state as GameState;
      expect(risen.lastTickAt).toBe(t0 + 1805_000);
      // …so the live tick resumes at once from there.
      store().advance(1);
      expect((store().state as GameState).lastTickAt).toBeGreaterThan(risen.lastTickAt);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('gameStore — Depraedatio (deposit / withdraw / sign)', () => {
  it('deposits with Avaritia at 0 — the gating rebalance removed the unlock', () => {
    patchGold(1000);
    store().depositThesaurus(100);
    expect(store().state?.lifetime.hoard.toNumber()).toBe(100);
    expect(store().notice).toBeNull();
  });

  it('refuses a deposit when gold is insufficient', () => {
    patchGold(40);
    store().depositThesaurus(100);
    expect(store().state?.lifetime.hoard.toNumber()).toBe(0);
    expect(store().notice).toMatch(/gold/i);
  });

  it('deposits instantly when paid, leaving the player slot free', () => {
    patchGold(2000);
    store().depositThesaurus(500);
    const s = store().state as GameState;
    expect(s.lifetime.hoard.toNumber()).toBe(500); // instant — no queue, no timer
    expect(s.lifetime.actionQueue).toHaveLength(0); // doesn't occupy the player slot
    expect(floor(s.lifetime.gold).toNumber()).toBe(1500);
    expect(store().notice).toBeNull();
  });

  it('withdraws the full amount from the reserve for the post-charge remainder in gold', () => {
    patchGold(2000);
    store().depositThesaurus(1000);
    const goldBefore = floor((store().state as GameState).lifetime.gold).toNumber();
    store().withdrawThesaurus(100);
    const after = store().state as GameState;
    expect(after.lifetime.hoard.toNumber()).toBe(900); // the full 100 left the reserve
    expect(floor(after.lifetime.gold).toNumber()).toBe(goldBefore + 85); // floor(100 × 0.85)
  });

  it('refuses a withdrawal beyond the hoard', () => {
    store().withdrawThesaurus(100);
    expect(store().notice).toBeTruthy();
  });

  it('chooses a contract for free once the reserve holds its tier; one per tier', () => {
    patchGold(2000);
    store().signSyngrapha('interest-rate'); // the reserve is empty: Tier I not held
    expect(store().notice).toBeTruthy();
    store().depositThesaurus(100); // Tier I
    store().signSyngrapha('interest-rate');
    const s = store().state as GameState;
    expect(s.lifetime.syngraphae).toEqual(['interest-rate']);
    expect(floor(s.lifetime.gold).toNumber()).toBe(1900); // only the deposit left the purse
    expect(store().notice).toBeNull();
    store().signSyngrapha('long-term'); // Tier I already has its contract
    expect(store().notice).toMatch(/already chosen/);
  });

  it('stores a maleficium in the private safe (Custody VIP) and swaps it for another', () => {
    const s0 = store().state as GameState;
    useGameStore.setState({
      state: {
        ...s0,
        lifetime: {
          ...s0.lifetime,
          hoard: bn(1_000_000),
          syngraphae: ['custody-vip'],
          maleficia: ['codex_gigas', 'dybbuk_box'],
        },
      },
    });
    store().toggleSafeItem('codex_gigas');
    expect(store().state?.lifetime.safeItem).toBe('codex_gigas');
    store().toggleSafeItem('dybbuk_box');
    expect(store().state?.lifetime.safeItem).toBe('dybbuk_box');
    store().toggleSafeItem('spear_of_longinus'); // not owned
    expect(store().notice).toBeTruthy();
  });
});

describe('gameStore — acolyte delegation', () => {
  it('the first tick auto-recruits one acolyte once Ira reaches level 1', () => {
    expect(store().state?.lifetime.acolytes ?? []).toHaveLength(0);
    store().advance(0.1);
    expect(store().state?.lifetime.acolytes ?? []).toHaveLength(0); // Ira 0: still none
    patchIraDevotion(179);
    store().advance(0.1);
    expect(store().state?.lifetime.acolytes ?? []).toHaveLength(0); // one soul short of Ira I
    patchIraDevotion(180);
    store().advance(0.1);
    expect(store().state?.lifetime.acolytes ?? []).toHaveLength(1);
  });

  it('assigns and unassigns Indagatio without occupying the player slot', () => {
    patchIraDevotion(180);
    store().advance(0.1); // recruit
    store().assignAcolyte('indagatio');
    const s = store().state as GameState;
    expect(s.lifetime.acolytes[0]!.assignedAction).toBe('indagatio');
    expect(s.lifetime.actionQueue).toHaveLength(0);
    expect(store().notice).toBeNull();

    store().unassignAcolyte('indagatio');
    const after = store().state as GameState;
    expect(after.lifetime.acolytes[0]!.assignedAction).toBeNull();
    expect(after.lifetime.acolytes[0]!.remainingSeconds).toBeNull();
  });

  it('refuses assignment of a non-delegatable action', () => {
    store().advance(0.1); // recruit
    store().assignAcolyte('emptio'); // Emptio needs a per-target maleficium — not delegatable
    expect(store().notice).toBeTruthy();
  });

  it('refuses assignment when all acolytes are busy', () => {
    patchIraDevotion(180);
    store().advance(0.1); // recruit (1 acolyte at Ira I)
    store().assignAcolyte('indagatio');
    expect(store().notice).toBeNull(); // the first assignment took the one acolyte
    store().assignAcolyte('indagatio'); // no one left to assign
    expect(store().notice).toMatch(/idle acolyte/i);
  });
});

/** Set a Sin's devotion to a given level so toggle-gated rites unlock. */
function patchSin(sin: 'ira', level: number): void {
  const s = store().state as GameState;
  useGameStore.setState({ state: { ...s, devotion: { ...s.devotion, [sin]: bn(180 ** level) } } });
}

describe('gameStore — auto-repeat wiring', () => {
  it('toggling auto-repeat on a toggle-unlocked rite starts a looping cycle and clears notices', () => {
    patchSin('ira', 1); // suggestion toggles at max Sin level 1 (any Sin, Ira included)
    patchInfluence(5000);
    store().toggleAutoRepeat('suggestion', true);
    const s = store().state as GameState;
    expect(s.lifetime.autoRepeat).toEqual(['suggestion']);
    expect(s.lifetime.actionQueue.some((t) => t.actionId === 'suggestion')).toBe(true);
    expect(store().notice).toBeNull();
  });

  it('toggling off removes the rite from the auto-repeat set', () => {
    patchSin('ira', 1);
    patchInfluence(5000);
    store().toggleAutoRepeat('suggestion', true);
    store().toggleAutoRepeat('suggestion', false);
    expect((store().state as GameState).lifetime.autoRepeat).toEqual([]);
  });

  it('is a no-op (no crash, empty set) for a rite that is not toggle-unlocked yet', () => {
    patchInfluence(5000); // every Sin at 0 — suggestion auto-repeat not yet available
    store().toggleAutoRepeat('suggestion', true);
    expect((store().state as GameState).lifetime.autoRepeat).toEqual([]);
  });
});

describe('gameStore — invocations', () => {
  function equipPower(ip: number): void {
    const s = store().state as GameState;
    // The Dadu grants +1 invoking power per copy (its player-eff bonus is inert to these gate tests).
    const maleficia = Array.from({ length: ip }, () => 'the_dadu');
    useGameStore.setState({ state: { ...s, lifetime: { ...s.lifetime, maleficia } } });
  }
  function patchSuperbia(level: number): void {
    const s = store().state as GameState;
    useGameStore.setState({
      state: { ...s, devotion: { ...s.devotion, superbia: bn(180 ** level) } },
    });
  }

  it('refuses to summon without invoking power / Sin level', () => {
    patchSouls(1_000_000);
    expect(store().summon('behemoth')).toBe(false); // reports the refusal (no Summon cue)
    expect(store().notice).toBeTruthy();
    expect(store().state?.lifetime.invocations.behemoth ?? 0).toBe(0);
  });

  it('summons when gated — normals are free upfront (cost is per-second upkeep)', () => {
    equipPower(4);
    patchSuperbia(2);
    patchSouls(1000);
    expect(store().summon('behemoth')).toBe(true); // no upfront cost; upkeep is paid per tick
    const s = store().state as GameState;
    expect(s.lifetime.invocations.behemoth).toBe(1);
    expect(floor(s.souls).toNumber()).toBe(1000); // souls untouched
    expect(store().notice).toBeNull();
  });

  it('dispels an active invocation', () => {
    equipPower(4);
    patchSuperbia(2);
    patchSouls(1_000_000);
    store().summon('behemoth');
    store().banish('behemoth');
    expect(store().state?.lifetime.invocations.behemoth ?? 0).toBe(0);
  });

  it('enforces the apex max-active cap (Doppelgaenger)', () => {
    equipPower(12);
    patchSuperbia(3);
    store().summon('doppelgaenger'); // free, max 1
    store().summon('doppelgaenger'); // second is rejected
    expect(store().state?.lifetime.invocations.doppelgaenger).toBe(1);
    expect(store().notice).toMatch(/limit/i);
  });

  it('markDoppelgaengerSeen sets the permanent flag (idempotent)', () => {
    expect(store().state?.flagDoppelgaengerSeen ?? false).toBe(false);
    store().markDoppelgaengerSeen();
    expect(store().state?.flagDoppelgaengerSeen).toBe(true);
    // Idempotent — a second call leaves it set without complaint.
    store().markDoppelgaengerSeen();
    expect(store().state?.flagDoppelgaengerSeen).toBe(true);
  });
});

describe('gameStore — answered incoming calls', () => {
  it('markCallAnswered records the call (idempotent) and it survives a reload', () => {
    expect(store().state?.callsAnswered).toBeUndefined();
    store().markCallAnswered('succubus');
    store().markCallAnswered('succubus'); // idempotent: recorded once
    expect(store().state?.callsAnswered).toEqual(['succubus']);
    // Persisted at once (no autosave wait): a reload re-reads it, so the call can never ring again.
    useGameStore.setState({ ready: false });
    store().init();
    expect(store().state?.callsAnswered).toEqual(['succubus']);
  });
});

describe('gameStore — the empty-handed warning', () => {
  it('stops the first soulless commit: the flag is set and persisted, nothing descends', () => {
    patchSouls(0);
    expect(store().warnEmptyHanded()).toBe(true);
    expect(store().emptyHandedWarning).toBe(true);
    expect(store().state?.emptyHandedWarned).toBe(true);
    // No teardown, no freeze: the lifetime is untouched and no descent screen opens.
    expect(store().katabasisPhase).toBeNull();
    expect(store().state?.inKatabasis).not.toBe(true);
    store().endEmptyHandedWarning();
    expect(store().emptyHandedWarning).toBe(false);
    // Persisted at once: a reload mid-warning cannot replay it.
    useGameStore.setState({ ready: false });
    store().init();
    expect(store().state?.emptyHandedWarned).toBe(true);
    expect(store().warnEmptyHanded()).toBe(false);
  });

  it('lets the second soulless commit descend', () => {
    patchSouls(0);
    expect(store().warnEmptyHanded()).toBe(true);
    store().endEmptyHandedWarning();
    expect(store().warnEmptyHanded()).toBe(false);
    expect(store().emptyHandedWarning).toBe(false);
  });

  it('never warns with souls in hand, and leaves the flag unset', () => {
    patchSouls(3);
    expect(store().warnEmptyHanded()).toBe(false);
    expect(store().emptyHandedWarning).toBe(false);
    expect(store().state?.emptyHandedWarned).toBeUndefined();
  });

  it('carries the flag through a Katabasis', () => {
    patchSouls(0);
    store().warnEmptyHanded();
    store().endEmptyHandedWarning();
    store().beginKatabasis();
    store().confirmKatabasis();
    expect(store().state?.emptyHandedWarned).toBe(true);
    expect(store().warnEmptyHanded()).toBe(false);
  });
});

describe('gameStore — the first-descent cinematic', () => {
  it('plays on the first commit: the flag is set at the commit and persisted, nothing descends yet', () => {
    patchSouls(5);
    expect(store().playFirstDescent()).toBe(true);
    expect(store().firstDescentPlaying).toBe(true);
    expect(store().state?.firstDescentSeen).toBe(true);
    // No teardown, no freeze: the hand-off begins the descent, not the commit.
    expect(store().katabasisPhase).toBeNull();
    expect(store().state?.inKatabasis).not.toBe(true);
    store().endFirstDescent();
    expect(store().firstDescentPlaying).toBe(false);
    // Persisted at once: a reload mid-cinematic cannot replay it.
    useGameStore.setState({ ready: false });
    store().init();
    expect(store().state?.firstDescentSeen).toBe(true);
    expect(store().playFirstDescent()).toBe(false);
    expect(store().firstDescentPlaying).toBe(false);
  });

  it('is not marked by a commit the empty-handed warning stops; the next commit plays it', () => {
    patchSouls(0);
    expect(store().warnEmptyHanded()).toBe(true);
    store().endEmptyHandedWarning();
    expect(store().state?.firstDescentSeen).toBeUndefined();
    expect(store().firstDescentPlaying).toBe(false);
    expect(store().warnEmptyHanded()).toBe(false);
    expect(store().playFirstDescent()).toBe(true);
  });

  it('carries the flag through a Katabasis, so the next descent skips it', () => {
    patchSouls(5);
    store().playFirstDescent();
    store().beginKatabasis();
    store().endFirstDescent();
    store().confirmKatabasis();
    expect(store().state?.firstDescentSeen).toBe(true);
    expect(store().playFirstDescent()).toBe(false);
  });

  it('a new game drops the overlay and plays it again on its first descent', () => {
    patchSouls(5);
    store().playFirstDescent();
    store().hardReset();
    expect(store().firstDescentPlaying).toBe(false);
    expect(store().state?.firstDescentSeen).toBeUndefined();
    expect(store().playFirstDescent()).toBe(true);
  });
});

describe('gameStore — Eternal Sin', () => {
  function maxAllSins(): void {
    const s = store().state as GameState;
    const devotion = { ...s.devotion };
    for (const sin of SINS) devotion[sin] = bn(180 ** 4);
    useGameStore.setState({ state: { ...s, devotion } });
  }

  it('offering is a no-op before all Sins are maxed', () => {
    patchSouls(1_000_000);
    store().offerEternal(1000);
    expect(store().state?.eternalDevotion.toNumber()).toBe(0);
    expect(eternalSinRevealed(store().state!)).toBe(false);
  });

  it('offers to the Eternal Sin once all Sins are maxed', () => {
    maxAllSins();
    patchSouls(5000);
    store().offerEternal(2000);
    expect(store().state?.eternalDevotion.toNumber()).toBe(2000);
    expect(floor(store().state!.souls).toNumber()).toBe(3000);
  });

  it('crossing the threshold names Semet, with no reveal screen of its own (ADR-040)', () => {
    maxAllSins();
    patchSouls(ETERNAL_SIN_THRESHOLD + 100);
    store().offerEternal(ETERNAL_SIN_THRESHOLD - 1);
    expect(eternalSinRevealed(store().state!)).toBe(false); // not yet
    store().offerEternal(1); // crosses
    expect(eternalSinRevealed(store().state!)).toBe(true);
    // The store no longer carries a one-shot reveal flag or its dismiss action.
    expect(store()).not.toHaveProperty('eternalReveal');
    expect(store()).not.toHaveProperty('dismissEternalReveal');
  });
});

describe('gameStore — sigil binding', () => {
  it('binds souls to a sigil, moving them out of the pool', () => {
    patchSouls(10_000);
    store().bind(6, 4000); // Valefor
    const s = store().state as GameState;
    expect(s.sigilBindings[6]?.toNumber()).toBe(4000);
    expect(floor(s.souls).toNumber()).toBe(6000);
  });

  it('rebinds to an absolute target (delta returns to the pool)', () => {
    patchSouls(10_000);
    store().bind(6, 4000);
    store().bind(6, 1000); // lower the binding → 3000 returns
    const s = store().state as GameState;
    expect(s.sigilBindings[6]?.toNumber()).toBe(1000);
    expect(floor(s.souls).toNumber()).toBe(9000);
  });

  it('unbinds entirely, returning all souls', () => {
    patchSouls(10_000);
    store().bind(6, 4000);
    store().unbind(6);
    const s = store().state as GameState;
    expect(s.sigilBindings[6]).toBeUndefined();
    expect(floor(s.souls).toNumber()).toBe(10_000);
  });

  it('bindings persist across a descent (no auto-unbind on beginKatabasis)', () => {
    patchSouls(10_000);
    store().bind(6, 4000);
    store().bind(7, 1000); // Aamon
    store().beginKatabasis();
    const s = store().state as GameState;
    expect(s.sigilBindings[6]?.toNumber()).toBe(4000);
    expect(s.sigilBindings[7]?.toNumber()).toBe(1000);
    expect(floor(s.souls).toNumber()).toBe(5000); // pool untouched by entering
  });

  it('unbindAll returns every bound soul to the pool at once', () => {
    patchSouls(10_000);
    store().bind(6, 4000);
    store().bind(7, 1000);
    store().unbindAll();
    const s = store().state as GameState;
    expect(s.sigilBindings[6]).toBeUndefined();
    expect(s.sigilBindings[7]).toBeUndefined();
    expect(floor(s.souls).toNumber()).toBe(10_000);
  });

  it('a bound sigil changes the modifier bundle', () => {
    patchSouls(10_000);
    const before = computeModifiers(store().state as GameState).goldRateMul;
    store().bind(6, 10_000); // Valefor: gold rate up
    const after = computeModifiers(store().state as GameState).goldRateMul;
    expect(after).toBeGreaterThan(before);
  });

  it('exports the current save and re-imports it (round-trip)', () => {
    patchSouls(98_765);
    const text = store().exportSave();
    expect(text).not.toBeNull();
    patchSouls(1); // perturb, then restore from the export
    expect(store().importSave(text as string)).toBe(true);
    expect(floor((store().state as GameState).souls).toNumber()).toBe(98_765);
  });

  it('rejects an invalid import and leaves the game untouched', () => {
    const before = store().state;
    expect(store().importSave('garbage')).toBe(false);
    expect(store().state).toBe(before);
  });
});
