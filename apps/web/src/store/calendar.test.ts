/** The fictional calendar through the store (ADR-044): the whole descent, reloads and freezes included. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '@panvitium/sim';
import { useGameStore } from './gameStore.js';
import { loadGame } from './persistence.js';

const store = () => useGameStore.getState();
const state = (): GameState => store().state as GameState;
const date = (): string => new Date(state().calendar.at).toISOString().slice(0, 16);
/** What a reload does: read the save back as a fresh page would. */
const reload = (now = Date.now()): GameState => loadGame(now).state;

describe('gameStore: the calendar', () => {
  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    useGameStore.setState({ state: null, katabasisPhase: null, titleOpen: false, ready: false });
    store().init();
  });

  it('opens on 1 January 2015, whatever the host says', () => {
    expect(date()).toBe('2015-01-01T09:00');
  });

  it('jumps once at the commit: not at the menu, the return scene or a reload', () => {
    store().beginKatabasis();
    expect(date()).toBe('2015-01-01T09:00');
    store().advance(3600); // the menu holds the world still
    expect(date()).toBe('2015-01-01T09:00');
    store().persist();
    expect(reload().calendar).toEqual(state().calendar); // reloaded inside the menu
    const started = state().startedAt;

    store().confirmKatabasis();
    expect(date()).toBe('2015-05-01T09:00');
    const saved = reload(); // the page is closed during the return scene
    expect(saved.calendar).toEqual(state().calendar);
    expect(saved.katabasisCount).toBe(1);
    store().landAnabasis();
    store().landAnabasis();
    expect(date()).toBe('2015-05-01T09:00');
    expect(state().startedAt).toBe(started);
  });

  it('opening the Ledger and leaving it costs no time', () => {
    store().openKatabasis();
    store().closeKatabasis();
    expect(date()).toBe('2015-01-01T09:00');
    expect(state().katabasisCount).toBe(0);
  });

  it('stands still while the game is closed, for a week or with the clock wound back', () => {
    store().advance(3600);
    store().persist();
    const before = state();
    for (const away of [7 * 86_400_000, -86_400_000]) {
      const back = reload(Date.now() + away);
      expect(back.calendar).toEqual(before.calendar);
      expect(back.lifetime.inbox).toEqual(before.lifetime.inbox);
      expect(String(back.souls)).toBe(String(before.souls));
    }
  });

  it('starts again in 2015 after a reset', () => {
    store().beginKatabasis();
    store().confirmKatabasis();
    store().hardReset();
    expect(date()).toBe('2015-01-01T09:00');
  });
});
