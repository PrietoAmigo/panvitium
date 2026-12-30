import { useGameStore } from '../store/gameStore.js';

/**
 * The gain the Settings' music volume (0 to 100) puts on every piece of music: the title's, the
 * background tracks and the Katabasis score. Each keeps its own level and fades, and is multiplied
 * by this, so 100 is the mix as designed. Squared, like the fades, so the loudness the ear hears
 * follows the slider roughly evenly. Calls and sound effects never pass through it.
 */
export function musicGain(volume: number): number {
  return (volume / 100) ** 2;
}

/** The live music gain, following the slider as it moves. */
export function useMusicGain(): number {
  return useGameStore((s) => musicGain(s.preferences.musicVolume));
}
