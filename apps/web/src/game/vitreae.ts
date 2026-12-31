/**
 * The Vitreae: the stained-glass plates the game flashes by, kept as a collection on the title menu.
 * View model only. Whether a plate has been seen is derived from the permanent story flags the save
 * already carries, so the collection needs no record of its own: it reaches old saves, follows the
 * save through export and cloud sync, and starts over with a New Game, as the achievements do.
 */
import type { GameState } from '@panvitium/sim';
import { strings } from '@panvitium/shared';
import { FIRST_DESCENT_PLATE_I, FIRST_DESCENT_PLATE_II } from '../ui/FirstDescent.js';
import { IMPERIUM_SUBLIMINAL } from './subliminals.js';

export type VitreaId = keyof typeof strings.vitreae.windows;

interface VitreaDef {
  readonly id: VitreaId;
  readonly src: string;
  /** Where the lancet's narrow crop is centred across the 16:9 plate (0: left edge, 1: right). */
  readonly focus: number;
  /** The colour of the light the window throws, taken from its glass. */
  readonly light: string;
  readonly seen: (state: GameState) => boolean;
}

/** Every stained-glass plate in the game, in the order a playthrough meets them. A new one is one
 *  more entry here and its words in `strings.vitreae.windows`. */
export const VITREAE: readonly VitreaDef[] = [
  {
    id: 'glove',
    src: FIRST_DESCENT_PLATE_I,
    focus: 0.46,
    light: '#d98a24',
    seen: (s) => s.firstDescentSeen === true,
  },
  {
    id: 'body',
    src: FIRST_DESCENT_PLATE_II,
    focus: 0.68,
    light: '#b3202a',
    seen: (s) => s.firstDescentSeen === true,
  },
  {
    // Flashed five seconds after Imperium ends the ward call, which sets this flag for good.
    id: 'ward',
    src: IMPERIUM_SUBLIMINAL,
    focus: 0.455,
    light: '#3f9fd6',
    seen: (s) => s.flagMarenDead === true,
  },
];

/** One window of the collection: its plate and words once seen, nothing but its place before. */
export type VitreaView =
  | {
      readonly id: VitreaId;
      readonly seen: true;
      readonly src: string;
      readonly focus: number;
      readonly light: string;
      readonly name: string;
      readonly alt: string;
    }
  | { readonly id: VitreaId; readonly seen: false };

export function buildVitreae(state: GameState | null): VitreaView[] {
  return VITREAE.map(({ id, src, focus, light, seen }) =>
    state !== null && seen(state)
      ? { id, seen: true, src, focus, light, ...strings.vitreae.windows[id] }
      : { id, seen: false },
  );
}
