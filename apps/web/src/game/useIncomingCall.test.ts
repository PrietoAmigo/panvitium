/**
 * The recording's head start: a ring starts downloading the caller's mp3, and answering plays that
 * same element instead of starting a second download. `Audio` is replaced by real <audio> elements
 * the tests can inspect (jsdom loads and plays nothing).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, StrictMode, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { SmartphoneCallIn } from '../menus/SmartphoneCallIn.js';
import { buildCallInView } from './callIn.js';
import { useIncomingCall, type IncomingCallController } from './useIncomingCall.js';

vi.mock('../menus/DegradedScene.js', () => ({ DegradedScene: () => null }));

const CALL = 'the-cycle-turns';
const ELIGIBLE = new Set([CALL]);
const NONE = new Set<string>();

let made: HTMLAudioElement[] = [];
let line: IncomingCallController;
let root: Root;

function Line(): ReactElement | null {
  line = useIncomingCall(true, ELIGIBLE, NONE);
  return null;
}
const voices = (): HTMLAudioElement[] => made.filter((a) => a.src.endsWith(`/${CALL}.mp3`));
const options = (): number => document.querySelectorAll('.callin-choice').length;
const advance = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));
const answer = (): void =>
  act(() => {
    line.answer();
    const call = buildCallInView(CALL)!;
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(SmartphoneCallIn, { call, onChoose: () => {}, onDone: () => {} }),
      ),
    );
  });

beforeEach(() => {
  vi.useFakeTimers();
  made = [];
  vi.spyOn(window, 'Audio').mockImplementation(function (src?: string) {
    const el = document.createElement('audio');
    if (src !== undefined) el.src = src;
    made.push(el);
    return el;
  } as unknown as () => HTMLAudioElement);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
  vi.spyOn(Math, 'random').mockReturnValue(0); // a call arrives on the first check
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(createElement(Line)));
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('useIncomingCall: the recording downloads while the phone rings', () => {
  it('starts the download with the ring, unplayed, and the answer plays that element', () => {
    expect(voices()).toHaveLength(0);
    advance(100);
    expect(line.ringing).toBe(CALL);
    expect(voices()).toHaveLength(1);
    const voice = voices()[0]!;
    expect(voice.preload).toBe('auto');
    const play = vi.mocked(HTMLMediaElement.prototype.play);
    expect(play.mock.contexts).not.toContain(voice);
    answer();
    expect(voices()).toHaveLength(1);
    expect(play.mock.contexts).toContain(voice);
  });

  it('times the call by the real length when it loaded before the answer', () => {
    advance(100);
    const voice = voices()[0]!;
    Object.defineProperty(voice, 'readyState', { value: 4 });
    Object.defineProperty(voice, 'duration', { value: 11 });
    answer();
    advance(11_000);
    expect(options()).toBe(0);
    advance(500);
    expect(options()).toBe(3);
  });

  it('tries the download again on the answer when it failed during the ring', () => {
    advance(100);
    Object.defineProperty(voices()[0]!, 'error', { value: { code: 4 } });
    answer();
    expect(voices().length).toBeGreaterThan(1);
  });
});
