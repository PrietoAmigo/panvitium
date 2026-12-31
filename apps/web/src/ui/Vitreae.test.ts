import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { strings } from '@panvitium/shared';
import { createInitialState, type GameState } from '@panvitium/sim';
import { VITREAE, buildVitreae } from '../game/vitreae.js';
import { useGameStore } from '../store/gameStore.js';
import { Vitreae } from './Vitreae.js';

const v = strings.vitreae;
const fresh = (): GameState => createInitialState('vitreae', 0);

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = null;
  root = null;
});

function render(state: GameState, onClose: () => void = () => undefined): HTMLDivElement {
  useGameStore.setState({ state });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Vitreae, { onClose })));
  return container;
}

const escape = (): void =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });

describe('buildVitreae', () => {
  const seenIds = (state: GameState | null): string[] =>
    buildVitreae(state)
      .filter((w) => w.seen)
      .map((w) => w.id);

  it('lights a window only once its plate has been shown', () => {
    expect(seenIds(null)).toEqual([]);
    expect(seenIds(fresh())).toEqual([]);
    expect(seenIds({ ...fresh(), firstDescentSeen: true })).toEqual(['glove', 'body']);
    expect(seenIds({ ...fresh(), flagMarenDead: true })).toEqual(['ward']);
  });

  it('gives nothing away about a window still sealed', () => {
    for (const w of buildVitreae(fresh())) expect(Object.keys(w).sort()).toEqual(['id', 'seen']);
  });

  it('points every window at a plate that ships', () => {
    for (const { src } of VITREAE) {
      expect(existsSync(resolve(process.cwd(), `public${src}`)), src).toBe(true);
    }
  });
});

describe('Vitreae', () => {
  it('shows a fresh game three sealed windows with nothing to open', () => {
    const el = render(fresh());
    expect(el.querySelectorAll('.vitrea--sealed')).toHaveLength(3);
    expect(el.querySelectorAll('.vitrea-open')).toHaveLength(0);
    expect(el.querySelectorAll('image')).toHaveLength(0);
    expect(el.textContent).toContain('0 of 3');
    for (const { name } of Object.values(v.windows)) expect(el.textContent).not.toContain(name);
  });

  it('opens a seen plate in full; Escape steps back to the windows, then out', () => {
    const onClose = vi.fn();
    const el = render({ ...fresh(), firstDescentSeen: true }, onClose);
    expect(el.textContent).toContain('2 of 3');
    const tile = el.querySelector<HTMLButtonElement>('.vitrea-open')!;
    act(() => tile.click());
    const img = el.querySelector('.vitrea-plate img')!;
    expect(img.getAttribute('alt')).toBe(v.windows.glove.alt);
    expect(img.getAttribute('src')).toBe(VITREAE[0]!.src);

    escape();
    expect(el.querySelector('.vitrea-plate')).toBeNull();
    expect(document.activeElement).toBe(tile);
    expect(onClose).not.toHaveBeenCalled();
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
