import { type ReactElement } from 'react';
import type { CurseId } from '../game/buffs.js';

/**
 * The two standing curses' icons, drawn on the 15 × 15 art-pixel grid the HUD's relics use (2px a
 * pixel at 30px). `#` is the accent at full strength, `+` the same dimmed.
 *   - Eclipsed: a black disc in a thin corona, with four long rays.
 *   - Fraying: a cord whose strands part and thin out as it comes down.
 */
const ART: Readonly<Record<CurseId, readonly string[]>> = {
  eclipsed: [
    '.......+.......',
    '.......#.......',
    '.+...+#+#+...+.',
    '...+##...##+...',
    '...#.......#...',
    '..+#.......#+..',
    '..#.........#..',
    '+#+.........+#+',
    '..#.........#..',
    '..+#.......#+..',
    '...#.......#...',
    '...+##...##+...',
    '.+...+#+#+...+.',
    '.......#.......',
    '.......+.......',
  ],
  fraying: [
    '.....##+##.....',
    '.....#+##+.....',
    '.....+##+#.....',
    '.....##+##.....',
    '.....#+##+.....',
    '.....+##+#.....',
    '....+#.#.#.....',
    '....#..#+.#....',
    '...+#..+#.#+...',
    '...#....#..#...',
    '..+#...+#..+#..',
    '..#....#....+#.',
    '.+.....+.....+.',
    '.+....+......+.',
    '......+........',
  ],
};

/** One curse's icon. Decorative: the ring that holds it carries the name. */
export function CurseIcon({ curse }: { curse: CurseId }): ReactElement {
  return (
    <svg
      className="buffs-hud-curse"
      viewBox="0 0 15 15"
      width={30}
      height={30}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {ART[curse].flatMap((row, y) =>
        [...row].map((c, x) =>
          c === '.' ? null : (
            <rect
              key={`${x}:${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill="currentColor"
              opacity={c === '#' ? 1 : 0.5}
            />
          ),
        ),
      )}
    </svg>
  );
}
