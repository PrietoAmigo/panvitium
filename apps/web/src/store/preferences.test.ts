/**
 * The device-local preferences (the Settings switches): defaults when nothing is stored, a saved
 * choice read back, every malformed or mistyped entry falling back to its default, and a blocked
 * store never throwing.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from './preferences.js';

const KEY = 'panvitium:prefs';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('preferences', () => {
  it('shows the Unveiling by default', () => {
    expect(DEFAULT_PREFERENCES.showUnveiling).toBe(true);
    expect(loadPreferences()).toEqual({ showUnveiling: true, musicVolume: 100 });
  });

  it('reads back a saved choice', () => {
    const quiet = { showUnveiling: false, musicVolume: 35 };
    savePreferences(quiet);
    expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual(quiet);
    expect(loadPreferences()).toEqual(quiet);
    savePreferences({ showUnveiling: true, musicVolume: 0 });
    expect(loadPreferences()).toEqual({ showUnveiling: true, musicVolume: 0 });
  });

  it('falls back to the defaults for anything it cannot read', () => {
    for (const raw of ['{not json', 'null', '42', '"off"', '[]', '{}', '{"showUnveiling":"no"}']) {
      localStorage.setItem(KEY, raw);
      expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    }
  });

  it('takes the default music volume for one stored before it existed, mistyped or out of range', () => {
    for (const musicVolume of [undefined, '50', null, -1, 101]) {
      localStorage.setItem(KEY, JSON.stringify({ showUnveiling: false, musicVolume }));
      expect(loadPreferences()).toEqual({ showUnveiling: false, musicVolume: 100 });
    }
  });

  it('keeps a known switch beside fields it does not know', () => {
    localStorage.setItem(KEY, JSON.stringify({ showUnveiling: false, volume: 0.4 }));
    expect(loadPreferences()).toEqual({ showUnveiling: false, musicVolume: 100 });
  });

  it('never throws when the store is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(() => savePreferences({ showUnveiling: false, musicVolume: 50 })).not.toThrow();
  });
});
