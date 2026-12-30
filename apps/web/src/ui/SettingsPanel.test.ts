/**
 * The Settings menu. The music volume: a slider at 100% by default, remembered in localStorage. The
 * pop-up switch: the Unveiling is on by default, and Off silences it on this device (remembered in
 * localStorage), On brings it back. The Save group: the Cloud Archive signed out and in, a bad
 * import, and the armed hard reset. And the gear's mark while a signed-in player's sync fails.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { strings } from '@panvitium/shared';
import { SettingsPanel } from './SettingsPanel.js';
import { useGameStore } from '../store/gameStore.js';
import { DEFAULT_PREFERENCES } from '../store/preferences.js';

let container: HTMLDivElement | null = null;
let root: Root | null = null;

const SIGNED_OUT = {
  user: null,
  authReady: true,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
} as const;
const real = useGameStore.getState();

beforeEach(() => {
  localStorage.clear();
  useGameStore.setState({
    settingsOpen: true,
    preferences: DEFAULT_PREFERENCES,
    ...SIGNED_OUT,
  });
});

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = null;
  root = null;
  useGameStore.setState({
    settingsOpen: false,
    preferences: DEFAULT_PREFERENCES,
    ...SIGNED_OUT,
    authReady: false,
    hardReset: real.hardReset,
    importSave: real.importSave,
    syncToServer: real.syncToServer,
  });
  localStorage.clear();
});

function render(): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(SettingsPanel)));
}

const s = strings.settings;

/** One of the Unveiling's two radios, found by its visible word. */
function unveilingRadio(word: string): HTMLInputElement {
  const group = container!.querySelector(`[role="radiogroup"][aria-label="${s.showUnveiling}"]`);
  const label = [...(group?.querySelectorAll('label') ?? [])].find((l) => l.textContent === word);
  const input = label?.querySelector('input[type="radio"]');
  if (!(input instanceof HTMLInputElement)) throw new Error(`Unveiling "${word}" not found`);
  return input;
}

function button(name: string): HTMLButtonElement {
  const found = [...container!.querySelectorAll('button')].find((b) => b.textContent === name);
  if (!found) throw new Error(`button "${name}" not found`);
  return found;
}

/** Type into a field as a real edit does: React tracks the value setter, so go through the
 *  prototype's. */
function type(input: HTMLInputElement, value: string): void {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('Settings — the music volume', () => {
  const slider = (): HTMLInputElement =>
    container!.querySelector<HTMLInputElement>('input[type="range"]')!;

  it('starts at 100%, and moving it sets and remembers the volume on this device', () => {
    render();
    expect(slider().getAttribute('aria-label')).toBe(s.musicVolume);
    expect(slider().getAttribute('aria-valuetext')).toBe('100%');
    expect(slider().value).toBe('100');
    type(slider(), '40');
    expect(useGameStore.getState().preferences.musicVolume).toBe(40);
    expect(slider().getAttribute('aria-valuetext')).toBe('40%');
    expect(container!.querySelector('.settings-range-value')?.textContent).toBe('40%');
    expect(JSON.parse(localStorage.getItem('panvitium:prefs') ?? 'null')).toEqual({
      ...DEFAULT_PREFERENCES,
      musicVolume: 40,
    });
  });
});

describe('Settings — the Unveiling switch', () => {
  it('sits under Pop-ups with its hint, on by default', () => {
    render();
    const dialog = container!.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain(s.popupsTitle);
    expect(dialog?.textContent).toContain(s.unveilingHint);
    expect(unveilingRadio(s.on).checked).toBe(true);
  });

  it('Off silences the Unveiling on this device; On brings it back', () => {
    render();
    act(() => unveilingRadio(s.off).click());
    expect(unveilingRadio(s.on).checked).toBe(false);
    expect(useGameStore.getState().preferences.showUnveiling).toBe(false);
    expect(JSON.parse(localStorage.getItem('panvitium:prefs') ?? 'null')).toEqual({
      ...DEFAULT_PREFERENCES,
      showUnveiling: false,
    });

    act(() => unveilingRadio(s.on).click());
    expect(unveilingRadio(s.on).checked).toBe(true);
    expect(useGameStore.getState().preferences.showUnveiling).toBe(true);
  });

  it('reflects a choice already made on this device', () => {
    useGameStore.setState({ preferences: { ...DEFAULT_PREFERENCES, showUnveiling: false } });
    render();
    expect(unveilingRadio(s.off).checked).toBe(true);
  });
});

describe('Settings — the Save group', () => {
  const t = strings.sync;

  it('signed out, the Cloud Archive asks for an email before it will send the link', () => {
    render();
    const email = container!.querySelector<HTMLInputElement>('input[type="email"]')!;
    expect(button(t.sendLink).disabled).toBe(true);
    type(email, 'someone@example.com');
    expect(button(t.sendLink).disabled).toBe(false);
  });

  it('signed in, it names the player and syncs, and spells out a failure', () => {
    const syncToServer = vi.fn(async () => undefined);
    useGameStore.setState({
      user: { id: 'u1', displayName: 'Vesper' } as ReturnType<typeof useGameStore.getState>['user'],
      syncStatus: 'error',
      syncError: 'the archive is shut',
      syncToServer,
    });
    render();
    const dialog = container!.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Vesper');
    expect(dialog.textContent).toContain(t.syncIdle);
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('the archive is shut');
    act(() => button(t.syncNow).click());
    expect(syncToServer).toHaveBeenCalledOnce();
    act(() => button(t.dismissError).click());
    expect(dialog.querySelector('[role="alert"]')).toBeNull();
  });

  it('a bad import says so and keeps the menu open', () => {
    render();
    const field = container!.querySelector<HTMLInputElement>(
      `input[aria-label="${s.importTitle}"]`,
    )!;
    expect(button(s.import).disabled).toBe(true);
    type(field, 'not a save');
    act(() => button(s.import).click());
    expect(container!.querySelector('[role="alert"]')?.textContent).toBe(s.importError);
    expect(useGameStore.getState().settingsOpen).toBe(true);
  });

  it('a good import closes the menu', () => {
    const importSave = vi.fn(() => true);
    useGameStore.setState({ importSave });
    render();
    type(
      container!.querySelector<HTMLInputElement>(`input[aria-label="${s.importTitle}"]`)!,
      ' a save ',
    );
    act(() => button(s.import).click());
    expect(importSave).toHaveBeenCalledWith('a save');
    expect(useGameStore.getState().settingsOpen).toBe(false);
  });

  it('erases only once armed and confirmed', () => {
    const hardReset = vi.fn();
    useGameStore.setState({ hardReset });
    render();
    act(() => button(s.reset).click());
    act(() => button(s.cancel).click());
    act(() => button(s.reset).click());
    expect(hardReset).not.toHaveBeenCalled();
    act(() => button(s.resetYes).click());
    expect(hardReset).toHaveBeenCalledOnce();
    expect(useGameStore.getState().settingsOpen).toBe(false);
  });
});

describe('Settings — the gear', () => {
  const alert = (): Element | null => container!.querySelector('.settings-gear-alert');

  it("is marked while a signed-in player's sync fails, and only then", () => {
    useGameStore.setState({ settingsOpen: false, syncStatus: 'error' });
    render();
    expect(alert()).toBeNull(); // signed out: nothing of theirs is failing to sync
    act(() =>
      useGameStore.setState({
        user: { id: 'u1', displayName: 'Vesper' } as ReturnType<
          typeof useGameStore.getState
        >['user'],
      }),
    );
    expect(alert()).not.toBeNull();
    act(() => useGameStore.setState({ syncStatus: 'ok' }));
    expect(alert()).toBeNull();
  });
});
