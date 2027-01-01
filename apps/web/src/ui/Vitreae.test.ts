import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { strings } from '@panvitium/shared';
import { createInitialState, tick, type GameState } from '@panvitium/sim';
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

const press = (key: string): void =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  });

describe('buildVitreae', () => {
  const seenIds = (state: GameState | null): string[] =>
    buildVitreae(state)
      .flat()
      .filter((w) => w.seen)
      .map((w) => w.id);

  it('lights a window only once its plate has been shown', () => {
    expect(seenIds(null)).toEqual([]);
    expect(seenIds(fresh())).toEqual([]);
    expect(seenIds({ ...fresh(), firstDescentSeen: true })).toEqual(['glove', 'body']);
    expect(seenIds({ ...fresh(), flagMarenDead: true })).toEqual(['ward']);
  });

  it("lights Fausto's windows as his letters are earned, not on their later arrival", () => {
    const s = fresh();
    const armed = {
      ...s,
      lifetime: { ...s.lifetime, emailArmedAt: { 'fausto-1': 5 } },
    };
    expect(seenIds(armed)).toEqual(['void']);
    // Either form of his third letter, or the record an older save kept of the one they replaced.
    for (const third of ['fausto-3-friend', 'fausto-3-foe', 'fausto-3']) {
      const s3 = { ...s, lifetime: { ...s.lifetime, emailArmedAt: { [third]: 9 } } };
      expect(seenIds(s3)).toEqual(['beast']);
    }
    // A letter kept from before its timer was recorded: its arrival is the record.
    const knock = { id: 'fausto-5', receivedAt: 0, readAt: null, sentAt: 0 };
    expect(seenIds({ ...s, lifetime: { ...s.lifetime, inbox: [knock] } })).toEqual(['guest']);
  });

  it("lights a window on the very tick that flashes Fausto's first plate", () => {
    const base = fresh();
    const inbox = [{ id: 'fr-stahl-1', receivedAt: 0, readAt: null, sentAt: 0 }];
    const s = { ...base, lifetime: { ...base.lifetime, inbox } };
    const { state, emailsTriggered } = tick(s, 0.1);
    expect(emailsTriggered).toContain('fausto-1');
    expect(seenIds(state)).toContain('void');
  });

  it('gives nothing away about a window still sealed', () => {
    for (const w of buildVitreae(fresh()).flat())
      expect(Object.keys(w).sort()).toEqual(['id', 'seen']);
  });

  it('points every window at a plate that ships', () => {
    for (const { src } of VITREAE.flat()) {
      expect(existsSync(resolve(process.cwd(), `public${src}`)), src).toBe(true);
    }
  });
});

describe('Vitreae', () => {
  it('shows a fresh game only sealed windows with nothing to open', () => {
    const el = render(fresh());
    expect(el.querySelectorAll('.vitrea-position span')).toHaveLength(7);
    expect(el.querySelector('.vitrea-name')?.textContent).toBe(v.sealed);
    expect(el.querySelectorAll('.vitrea-open')).toHaveLength(0);
    expect(el.querySelectorAll('image')).toHaveLength(0);
    expect(el.textContent).toContain('0 of 7');
    for (const { name } of Object.values(v.windows)) expect(el.textContent).not.toContain(name);
  });

  it('centres the first seen plate and wraps in both directions, including sealed windows', () => {
    const el = render({ ...fresh(), flagMarenDead: true });
    const position = () =>
      [...el.querySelectorAll('.vitrea-position span')].findIndex((dot) =>
        dot.hasAttribute('aria-current'),
      );
    expect(position()).toBe(2);
    expect(el.querySelector('.vitrea-open')?.getAttribute('aria-label')).toBe(v.windows.ward.name);
    press('ArrowLeft');
    expect(position()).toBe(1);
    expect(el.querySelector('.vitrea-open')).toBeNull();
    expect(el.querySelector('.vitrea-name')?.textContent).toBe(v.sealed);
    press('ArrowLeft');
    act(() => el.querySelector<HTMLButtonElement>('.vitrea-prev')!.click());
    expect(position()).toBe(6);
    act(() => el.querySelector<HTMLButtonElement>('.vitrea-next')!.click());
    expect(position()).toBe(0);
  });

  it('opens only the centre and leaves the selection alone while viewing the full plate', () => {
    const el = render({ ...fresh(), firstDescentSeen: true });
    expect(el.querySelectorAll('.vitrea-open')).toHaveLength(1);
    press('ArrowRight');
    act(() => el.querySelector<HTMLButtonElement>('.vitrea-open')!.click());
    expect(el.querySelector('.vitrea-plate img')?.getAttribute('alt')).toBe(v.windows.body.alt);
    press('ArrowRight');
    press('Escape');
    expect(el.querySelector('.vitrea-name')?.textContent).toBe(v.windows.body.name);
  });

  it('opens a seen plate in full; Escape steps back to the windows, then out', () => {
    const onClose = vi.fn();
    const el = render({ ...fresh(), firstDescentSeen: true }, onClose);
    expect(el.textContent).toContain('2 of 7');
    const tile = el.querySelector<HTMLButtonElement>('.vitrea-open')!;
    act(() => tile.click());
    const img = el.querySelector('.vitrea-plate img')!;
    expect(img.getAttribute('alt')).toBe(v.windows.glove.alt);
    expect(img.getAttribute('src')).toBe(VITREAE[0]![0]!.src);

    press('Escape');
    expect(el.querySelector('.vitrea-plate')).toBeNull();
    expect(document.activeElement).toBe(tile);
    expect(onClose).not.toHaveBeenCalled();
    press('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
