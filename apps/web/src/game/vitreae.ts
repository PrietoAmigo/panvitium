/**
 * The Vitreae: the stained-glass plates the game flashes by, kept as a collection on the title menu.
 * View model only. Whether a plate has been seen is derived from the permanent records the save
 * already carries (two story flags, and the letters earned), so the collection needs no record of its own: it reaches old saves, follows the
 * save through export and cloud sync, and starts over with a New Game, as the achievements do.
 */
import type { GameState } from '@panvitium/sim';
import { strings } from '@panvitium/shared';
import { FIRST_DESCENT_PLATE_I, FIRST_DESCENT_PLATE_II } from '../ui/FirstDescent.js';
import { FAUSTO_SUBLIMINALS, IMPERIUM_SUBLIMINAL } from './subliminals.js';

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

/** Whether one of Fausto's letters has been earned, the moment its plate flashes: its timer is armed,
 *  or it has arrived. Both records are permanent. */
const earned =
  (...ids: string[]) =>
  ({ lifetime }: GameState): boolean =>
    ids.some(
      (id) => lifetime.emailArmedAt[id] !== undefined || lifetime.inbox.some((e) => e.id === id),
    );

/** Every stained-glass plate in the game, tier by tier: the player's own rites above, Fausto's
 *  approach below. A new one is one more entry here and its words in `strings.vitreae.windows`. */
export const VITREAE: readonly (readonly VitreaDef[])[] = [
  [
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
      focus: 0.66,
      light: '#b3202a',
      seen: (s) => s.firstDescentSeen === true,
    },
    {
      // Flashed five seconds after Imperium ends the ward call, which sets this flag for good.
      id: 'ward',
      src: IMPERIUM_SUBLIMINAL,
      focus: 0.47,
      light: '#3f9fd6',
      seen: (s) => s.flagMarenDead === true,
    },
  ],
  [
    {
      id: 'void',
      src: FAUSTO_SUBLIMINALS['fausto-1']!,
      focus: 0.5,
      light: '#c2331c',
      seen: earned('fausto-1'),
    },
    {
      id: 'serpent',
      src: FAUSTO_SUBLIMINALS['fausto-2']!,
      focus: 0.5,
      light: '#c2331c',
      seen: earned('fausto-2'),
    },
    {
      id: 'beast',
      src: FAUSTO_SUBLIMINALS['fausto-3-friend']!,
      focus: 0.38,
      light: '#c2331c',
      // Either form of his third letter, or the one it replaced, which an older save may have earned.
      seen: earned('fausto-3-friend', 'fausto-3-foe', 'fausto-3'),
    },
    {
      // The knock.
      id: 'guest',
      src: FAUSTO_SUBLIMINALS['fausto-5']!,
      focus: 0.52,
      light: '#c2331c',
      seen: earned('fausto-5'),
    },
  ],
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

export function buildVitreae(state: GameState | null): VitreaView[][] {
  return VITREAE.map((tier) =>
    tier.map(({ id, src, focus, light, seen }) =>
      state !== null && seen(state)
        ? { id, seen: true, src, focus, light, ...strings.vitreae.windows[id] }
        : { id, seen: false },
    ),
  );
}
