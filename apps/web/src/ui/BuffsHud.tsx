import { type CSSProperties, type ReactElement } from 'react';
import { strings } from '@panvitium/shared';
import { buffAriaLabel, buildBuffs, ringFraction, type BuffView } from '../game/buffs.js';
import { formatDuration, formatShortDuration } from '../game/format.js';
import { PixelSprite } from '../menus/PixelRelic.js';
import { RARITY } from '../menus/relics.js';
import { useGameStore } from '../store/gameStore.js';
import { CurseIcon } from './CurseIcon.js';
import { Tip, type TipContent } from './Tip.js';
import './buffs-hud.css';

/** The relic art's box inside a ring, in px (design handoff). */
const ART_BOX = 30;
/** Its art-pixel size: the Loculi's pixelation, finer (the reliquary's is 3) so a 30px relic reads. */
const ART_PIXEL = 2;
/** Art pixels on the relic's long side. The sprite pads one outline pixel each side, so this fills
 *  the box in whole art pixels (15 × 2px = 30px), crisp at 1× rather than smeared across fractions. */
const ART_GRID = ART_BOX / ART_PIXEL - 2;

/** The ring's middle: the curse's icon, the relic in pixel art where it has art, else the magnitude glyph. */
function RingArt({ ring }: { ring: BuffView }): ReactElement {
  if (ring.curse) return <CurseIcon curse={ring.curse} />;
  const glyph = <span className="buffs-hud-glyph">{ring.glyph}</span>;
  if (!ring.img || !ring.rarity) return glyph;
  return (
    <span className="buffs-hud-art">
      <PixelSprite
        src={ring.img}
        grid={ART_GRID}
        pixelSize={ART_PIXEL}
        rgb={RARITY[ring.rarity].rgb}
        fallback={glyph}
      />
    </span>
  );
}

/** A call's accent, the muted rose its ring wears (`--buff-accent` in buffs-hud.css). */
const CALL_ACCENT = '#de9493';
/** A curse's accent, the debuff red (`--buff-accent` in buffs-hud.css). */
const CURSE_ACCENT = '#e97871';

/** The ring's hover card. Its words are already in the ring's name. */
function buffTip(ring: BuffView): TipContent {
  return {
    name: ring.name,
    lines: ring.effects,
    ...(ring.remainingSec !== null
      ? { foot: `${formatDuration(ring.remainingSec * 1000)} ${strings.maleficia.buffRemaining}` }
      : {}),
    ...(ring.kind === 'call' ? { accent: CALL_ACCENT } : {}),
    ...(ring.kind === 'curse' ? { accent: CURSE_ACCENT } : {}),
  };
}

/**
 * The buffs HUD (Claude Design "Temporary buffs HUD" handoff, board 2a): a column of rings between
 * the Influence and Desidia vessels, one per standing curse (Reverse crucified, Smitten: a full red ring with
 * its icon and no countdown), live single-use maleficium or answered call (in that order, the timed
 * ones soonest to expire first), wrapping into a further column when the band is full. Each ring drains as its timer runs down and carries the relic art (or the
 * call's multiplier) with a short countdown beneath; hovering or focusing it opens its hover card
 * (`Tip`) with its name, its effect lines and the exact time left. Renders nothing while no buff runs.
 *
 * Reads the stable `state` and derives the rings in render (the repo's Zustand guidance); the store's
 * 10 Hz tick redraws the countdowns, and a ring leaves on the tick its buff expires. Mounting and
 * visibility are owned by App (the Desidia rule: hidden over the Loculi).
 */
export function BuffsHud(): ReactElement | null {
  const state = useGameStore((s) => s.state);
  const rings = state ? buildBuffs(state) : [];

  if (rings.length === 0) return null;

  return (
    <div className="buffs-hud" role="group" aria-label={strings.buffs.label}>
      {rings.map((ring) => (
        <Tip key={ring.id} tip={buffTip(ring)} side="right">
          <div className={`buffs-hud-tile buffs-hud-tile--${ring.kind}`}>
            <button
              type="button"
              className="buffs-hud-ring"
              style={
                { '--buff-fill': `${(ringFraction(ring) * 100).toFixed(2)}%` } as CSSProperties
              }
              aria-label={buffAriaLabel(ring)}
            >
              <span className="buffs-hud-disc">
                <RingArt ring={ring} />
              </span>
            </button>
            {ring.remainingSec !== null && (
              <span className="buffs-hud-time" aria-hidden="true">
                {formatShortDuration(ring.remainingSec * 1000)}
              </span>
            )}
          </div>
        </Tip>
      ))}
    </div>
  );
}
