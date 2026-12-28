/**
 * The room's degradation pass holds still while the scene is covered. An opaque full-surface menu
 * (the Chthonic Logos) hides the room entirely, so the pass stops rendering frames no one can see
 * and resumes when the menu closes. The engine is stubbed: jsdom has no 2D canvas, and this pins
 * only when the pass runs, and what it is given to draw.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const engine = vi.hoisted(() => ({
  running: false,
  starts: 0,
  stops: 0,
  scenes: [] as { bg: unknown; loading?: boolean; animate: boolean }[],
}));

vi.mock('./degrade.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./degrade.js')>();
  class FakePass {
    set(): void {}
    setGlows(): void {}
    setScene(scene: { bg: unknown; loading?: boolean }, animate: boolean): void {
      engine.scenes.push({ ...scene, animate });
    }
    start(): void {
      engine.running = true;
      engine.starts += 1;
    }
    stop(): void {
      engine.running = false;
      engine.stops += 1;
    }
  }
  return { ...actual, DegradePass: FakePass };
});

import { DegradedScene, pinImage } from './DegradedScene.js';

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function render(paused: boolean): void {
  if (!container) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(createElement(DegradedScene, { roomId: 'studio', backdrop: '', paused }));
  });
}

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = null;
  root = null;
  engine.running = false;
  engine.starts = 0;
  engine.stops = 0;
  engine.scenes = [];
  vi.unstubAllGlobals();
});

describe('DegradedScene', () => {
  it('runs the pass while the room is in view', () => {
    render(false);
    expect(engine.running).toBe(true);
  });

  it('holds the pass while the room is covered, and resumes when it is uncovered', () => {
    render(false);
    render(true);
    expect(engine.running).toBe(false);
    const stops = engine.stops;
    render(true); // staying covered does not restart it
    expect(engine.running).toBe(false);
    expect(engine.stops).toBe(stops);
    render(false);
    expect(engine.running).toBe(true);
  });

  it('is held once mounted already covered', () => {
    render(true);
    expect(engine.running).toBe(false);
  });

  it('stops the pass when it unmounts', () => {
    render(false);
    act(() => root!.unmount());
    root = null;
    expect(engine.running).toBe(false);
  });
});

/** Bitmaps by url: `fetch` + `createImageBitmap` stubs whose loads land when told to. */
function stubBitmaps(): { land: (url: string) => Promise<void>; fetches: string[] } {
  const waiting = new Map<string, () => void>();
  const fetches: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    fetches.push(url);
    return new Promise((resolve) => {
      waiting.set(url, () => resolve({ ok: true, blob: () => Promise.resolve(url) }));
    });
  });
  vi.stubGlobal('createImageBitmap', (url: string) =>
    Promise.resolve({ url, width: 1680, height: 936 }),
  );
  return {
    fetches,
    land: async (url) => {
      await act(async () => {
        const pinned = pinImage(url);
        waiting.get(url)?.();
        await pinned;
      });
    },
  };
}

function show(roomId: string, backdrop: string): void {
  if (!container) render(false);
  act(() => {
    root!.render(createElement(DegradedScene, { roomId, backdrop } as never));
  });
}

const last = (): { bg: unknown; loading?: boolean; animate: boolean } =>
  engine.scenes[engine.scenes.length - 1]!;

describe('the room art', () => {
  it('draws a pinned plate on the very first frame of its room', async () => {
    const { land } = stubBitmaps();
    await land('/first/altar.png');
    await land('/first/studio.png');
    show('altar', '/first/altar.png');
    engine.scenes = [];
    show('studio', '/first/studio.png');
    expect(engine.scenes).toHaveLength(1);
    expect(last()).toMatchObject({
      bg: { url: '/first/studio.png' },
      loading: false,
      animate: true,
    });
  });

  it('fetches a plate once, however often it is asked for', async () => {
    const { land, fetches } = stubBitmaps();
    void pinImage('/once.png');
    show('altar', '/once.png');
    await land('/once.png');
    await pinImage('/once.png');
    expect(fetches).toEqual(['/once.png']);
    expect(last()).toMatchObject({ bg: { url: '/once.png' }, loading: false });
  });

  it('tells the curtain to wait for a new room still loading, then reveals it', async () => {
    const { land } = stubBitmaps();
    await land('/wait/altar.png');
    show('altar', '/wait/altar.png');
    void pinImage('/wait/studio.png');
    show('studio', '/wait/studio.png');
    expect(last()).toMatchObject({ bg: null, loading: true, animate: true });
    await land('/wait/studio.png');
    expect(last()).toMatchObject({
      bg: { url: '/wait/studio.png' },
      loading: false,
      animate: false,
    });
  });

  it('keeps the plate it has when the same room changes plate, until the new one loads', async () => {
    const { land } = stubBitmaps();
    await land('/keep/desk.png');
    show('studio', '/keep/desk.png');
    void pinImage('/keep/ringing.png');
    show('studio', '/keep/ringing.png');
    expect(last()).toMatchObject({ bg: { url: '/keep/desk.png' }, animate: false });
    await land('/keep/ringing.png');
    expect(last()).toMatchObject({ bg: { url: '/keep/ringing.png' }, animate: false });
  });

  it('does not hold the curtain on a plate that failed to load', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    vi.stubGlobal(
      'Image',
      class {
        onerror: (() => void) | null = null;
        set src(_: string) {
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
    show('studio', '/broken.png');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(last()).toMatchObject({ bg: null, loading: false });
  });
});
