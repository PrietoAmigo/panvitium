import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { GameState } from '@panvitium/sim';
import {
  ALTAR_DRUMS_SRC,
  ALTAR_DRUMS_VOLUME,
  BACKGROUND_FADE_IN_MS,
  BACKGROUND_FADE_OUT_MS,
  BACKGROUND_MUSIC_SRC,
  BACKGROUND_MUSIC_VOLUME,
  BackgroundMusic,
  CALL_DUCK,
  CALL_DUCK_MS,
} from './BackgroundMusic.js';
import { App } from '../App.js';
import { useGameStore } from '../store/gameStore.js';
import { DEFAULT_PREFERENCES } from '../store/preferences.js';
import { MENU_MUSIC_VOLUME, TitleSequence } from '../ui/TitleSequence.js';
import { KATABASIS_MUSIC_VOLUME } from '../menus/katabasisMusic.js';
import { TRANSIT_HOLD_MS } from '../menus/Katabasis.js';
import { KatabasisModal } from '../ui/KatabasisModal.js';
import { musicGain } from './musicGain.js';

// The room's canvas pass needs a real 2D context (none under jsdom).
vi.mock('../menus/DegradedScene.js', () => ({
  DegradedScene: () => null,
  preloadImage: () => undefined,
  decodeImage: () => new Promise(() => undefined),
}));
// The sync panel probes the network on mount.
vi.mock('../ui/SyncPanel.js', () => ({ SyncPanel: () => null }));
HTMLCanvasElement.prototype.getContext = (() =>
  null) as unknown as typeof HTMLCanvasElement.prototype.getContext;

// jsdom has no real media element: track what is playing.
const sounding = new Set<HTMLMediaElement>();
const media = window.HTMLMediaElement.prototype;
media.play = function (this: HTMLMediaElement) {
  sounding.add(this);
  return Promise.resolve();
};
media.pause = function (this: HTMLMediaElement) {
  sounding.delete(this);
};
media.load = () => undefined;

const FULL = BACKGROUND_MUSIC_VOLUME;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  // The fades are timed against the clock and stepped by animation frames: fake both.
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'Date',
    ],
  });
  sounding.clear();
  localStorage.clear();
  useGameStore.setState({ preferences: DEFAULT_PREFERENCES });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const el = (): HTMLAudioElement =>
  container.querySelector<HTMLAudioElement>(`audio[src="${BACKGROUND_MUSIC_SRC}"]`)!;
const drums = (): HTMLAudioElement =>
  container.querySelector<HTMLAudioElement>(`audio[src="${ALTAR_DRUMS_SRC}"]`)!;
/** Let `ms` pass, and a couple of frames for a fade due by then to land. */
const pass = (ms: number): void => act(() => void vi.advanceTimersByTime(ms + 40));

describe('BackgroundMusic', () => {
  const show = (playing: boolean, ducked = false, atAltar = false): void =>
    act(() => root.render(createElement(BackgroundMusic, { playing, atAltar, ducked })));

  it('loops, and rises from silence to full over ten seconds', () => {
    expect(BACKGROUND_FADE_IN_MS).toBe(10_000);
    show(true);
    expect(el().loop).toBe(true);
    expect(sounding.has(el())).toBe(true);
    expect(el().volume).toBe(0);
    pass(5000);
    expect(el().volume).toBeGreaterThan(0);
    expect(el().volume).toBeLessThan(FULL / 2);
    pass(4500);
    expect(el().volume).toBeLessThan(FULL);
    pass(500);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('falls fast to a stop from wherever it stands, and starts over next time', () => {
    show(true);
    pass(5000);
    el().currentTime = 5;
    show(false);
    pass(BACKGROUND_FADE_OUT_MS);
    expect(el().volume).toBe(0);
    expect(sounding.has(el())).toBe(false);
    expect(el().currentTime).toBe(0);
    show(true);
    expect(sounding.has(el())).toBe(true);
    pass(BACKGROUND_FADE_IN_MS);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('drops to a quarter for a call and returns after it, never stopping', () => {
    expect(CALL_DUCK).toBe(0.25);
    show(true);
    pass(BACKGROUND_FADE_IN_MS);
    show(true, true);
    pass(CALL_DUCK_MS);
    expect(el().volume).toBeCloseTo(FULL / 4, 10);
    expect(sounding.has(el())).toBe(true);
    show(true, false);
    pass(CALL_DUCK_MS);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('a call during the fade-in holds a quarter of the fade, which goes on beneath it', () => {
    show(true);
    pass(4000);
    show(true, true);
    pass(BACKGROUND_FADE_IN_MS);
    expect(el().volume).toBeCloseTo(FULL / 4, 10);
  });

  it('lays the looping drums over the track at the altar, by the same fades and call rule', () => {
    show(true);
    pass(BACKGROUND_FADE_IN_MS);
    expect(sounding.has(drums())).toBe(false);
    show(true, false, true);
    expect(drums().loop).toBe(true);
    expect(ALTAR_DRUMS_VOLUME).toBeLessThan(FULL / 2); // behind the track, never in front
    expect(sounding.has(drums())).toBe(true);
    expect(drums().volume).toBe(0);
    pass(5000);
    expect(drums().volume).toBeGreaterThan(0);
    expect(drums().volume).toBeLessThan(ALTAR_DRUMS_VOLUME / 2);
    pass(5000);
    expect(drums().volume).toBeCloseTo(ALTAR_DRUMS_VOLUME, 10);
    show(true, true, true);
    pass(CALL_DUCK_MS);
    expect(drums().volume).toBeCloseTo(ALTAR_DRUMS_VOLUME / 4, 10);
    show(true, false, false);
    pass(BACKGROUND_FADE_OUT_MS);
    // Out of the room the drums are gone; the track beneath never stopped.
    expect(sounding.has(drums())).toBe(false);
    expect(el().volume).toBeCloseTo(FULL, 10);
    expect(sounding.has(el())).toBe(true);
  });
});

describe('the music volume setting', () => {
  const setVolume = (v: number): void => act(() => useGameStore.getState().setMusicVolume(v));

  it('leaves the mix as designed at 100, silences it at 0, and falls steadily between', () => {
    expect(musicGain(100)).toBe(1);
    expect(musicGain(0)).toBe(0);
    expect(musicGain(50)).toBeCloseTo(0.25, 10);
  });

  it('scales both tracks and the call rule, and never restarts a fade', () => {
    const show = (ducked: boolean): void =>
      act(() =>
        root.render(createElement(BackgroundMusic, { playing: true, atAltar: true, ducked })),
      );
    show(false);
    pass(5000);
    const before = el().volume;
    setVolume(50);
    expect(el().volume).toBeCloseTo(before / 4, 10);
    pass(5000); // the fade-in still ends on time
    expect(el().volume).toBeCloseTo(FULL / 4, 10);
    expect(drums().volume).toBeCloseTo(ALTAR_DRUMS_VOLUME / 4, 10);
    show(true);
    pass(CALL_DUCK_MS);
    expect(el().volume).toBeCloseTo(FULL / 16, 10);
    setVolume(0);
    expect(el().volume).toBe(0);
    show(false);
    pass(CALL_DUCK_MS);
    setVolume(100);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('reaches the title music, live', () => {
    useGameStore.setState({ titleOpen: true });
    act(() => root.render(createElement(TitleSequence)));
    const title = container.querySelector('audio')!;
    expect(title.volume).toBeCloseTo(MENU_MUSIC_VOLUME, 10);
    setVolume(50);
    expect(title.volume).toBeCloseTo(MENU_MUSIC_VOLUME / 4, 10);
  });

  it('reaches the Katabasis score, whose fade goes on beneath it', () => {
    useGameStore.setState({ state: null, ready: false, titleOpen: false });
    useGameStore.getState().init();
    act(() => useGameStore.getState().beginKatabasis());
    act(() => root.render(createElement(KatabasisModal)));
    const score = container.querySelector('audio')!;
    pass(TRANSIT_HOLD_MS / 2);
    setVolume(50);
    pass(TRANSIT_HOLD_MS / 2);
    expect(score.volume).toBeCloseTo(KATABASIS_MUSIC_VOLUME / 4, 10);
    setVolume(100);
    expect(score.volume).toBeCloseTo(KATABASIS_MUSIC_VOLUME, 10);
  });
});

describe('when the background music plays (App)', () => {
  const store = (): ReturnType<typeof useGameStore.getState> => useGameStore.getState();
  beforeEach(() => {
    useGameStore.setState({
      state: null,
      ready: false,
      katabasisPhase: null,
      katabasisEntry: null,
      emptyHandedWarning: false,
      firstDescentPlaying: false,
      titleOpen: true,
    });
    store().init();
  });
  const enter = (): void => {
    act(() => root.render(createElement(App)));
    act(() => store().dismissTitle());
    pass(BACKGROUND_FADE_IN_MS);
  };

  it('is silent under the title menu and rises once play begins', () => {
    act(() => root.render(createElement(App)));
    pass(1000);
    expect(sounding.has(el())).toBe(false);
    act(() => store().dismissTitle());
    expect(sounding.has(el())).toBe(true);
    pass(BACKGROUND_FADE_IN_MS);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('drums in the Altar Room alone', () => {
    const go = (label: string): void =>
      act(() =>
        container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click(),
      );
    enter();
    expect(drums().volume).toBeCloseTo(ALTAR_DRUMS_VOLUME, 10);
    go('To the Studio');
    pass(BACKGROUND_FADE_OUT_MS);
    expect(sounding.has(drums())).toBe(false);
    expect(el().volume).toBeCloseTo(FULL, 10);
    go('To the Altar');
    expect(sounding.has(drums())).toBe(true);
    expect(drums().volume).toBe(0);
    pass(BACKGROUND_FADE_IN_MS);
    expect(drums().volume).toBeCloseTo(ALTAR_DRUMS_VOLUME, 10);
  });

  it('plays on over the Ledger, which commits nothing', () => {
    enter();
    act(() => store().openKatabasis());
    pass(BACKGROUND_FADE_OUT_MS);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('falls silent on the descent, stays so through Anabasis, and rises on the landing', () => {
    enter();
    act(() => store().beginKatabasis());
    pass(BACKGROUND_FADE_OUT_MS);
    expect(sounding.has(el())).toBe(false);
    expect(sounding.has(drums())).toBe(false);
    act(() => store().confirmKatabasis());
    pass(1000);
    expect(sounding.has(el())).toBe(false);
    expect(sounding.has(drums())).toBe(false);
    act(() => store().landAnabasis());
    expect(sounding.has(el())).toBe(true);
    expect(el().volume).toBe(0);
    pass(BACKGROUND_FADE_IN_MS);
    expect(el().volume).toBeCloseTo(FULL, 10);
  });

  it('falls silent from the first moment of the first-descent cinematic', () => {
    enter();
    act(() => useGameStore.setState({ firstDescentPlaying: true }));
    pass(BACKGROUND_FADE_OUT_MS);
    expect(sounding.has(el())).toBe(false);
  });

  it('stays silent when a save closed mid-Katabasis is reopened', () => {
    act(() => store().beginKatabasis());
    useGameStore.setState({ state: { ...(store().state as GameState) }, katabasisEntry: null });
    act(() => root.render(createElement(App)));
    act(() => store().dismissTitle());
    pass(1000);
    expect(sounding.has(el())).toBe(false);
  });
});
