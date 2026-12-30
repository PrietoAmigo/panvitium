import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ASSET_BASE } from '../menus/degrade.data.js';
import { fadeVolume } from '../menus/katabasisMusic.js';
import { loadLoop, startLoop, type LoopVoice } from './gaplessLoop.js';
import { useMusicGain } from './musicGain.js';

/**
 * The game's background music ("The Hollow Vigil"): two tracks looped through Web Audio, whose wrap
 * has no gap (see `gaplessLoop.ts`; no new dependency, ADR-014). The main track plays the whole time the player is in the world above; its drums join it in the Altar Room alone.
 * App decides when that is; the title menu and the descent have music of their own.
 */

export const BACKGROUND_MUSIC_SRC = `${ASSET_BASE}/music/the_hollow_vigil.mp3`;
/** The drums laid over it. The two share no pulse, so they are never synced. */
export const ALTAR_DRUMS_SRC = `${ASSET_BASE}/music/the_hollow_vigil_drums.mp3`;
/** The main track at full presence. */
export const BACKGROUND_MUSIC_VOLUME = 0.3;
/** The drums at full presence: faint, about 9 dB beneath the main track (their file is the louder
 *  of the two by 2.6 dB). */
export const ALTAR_DRUMS_VOLUME = 0.08;
/** The long rise out of silence: after the title menu, after each Anabasis, and (the drums) on
 *  entering the Altar Room. */
export const BACKGROUND_FADE_IN_MS = 10_000;
/** The quick fall into silence: when a Katabasis is triggered, and (the drums) on leaving the room. */
export const BACKGROUND_FADE_OUT_MS = 700;
/** What a call on the line leaves of the volume, wherever its fade stands. */
export const CALL_DUCK = 0.25;
/** How long the music takes to step back for a call, and to return after it. */
export const CALL_DUCK_MS = 500;

/**
 * Run `set` from `from` to `to` over `ms` along the score's fade curve, then `onLand`. Timed against
 * the clock, not counted in frames. Returns the cancel.
 */
function runFade(
  from: number,
  to: number,
  ms: number,
  set: (v: number) => void,
  onLand?: () => void,
): () => void {
  if (from === to) {
    onLand?.();
    return () => undefined;
  }
  const start = performance.now();
  let raf = 0;
  const step = (): void => {
    const t = (performance.now() - start) / ms;
    set(fadeVolume(from, to, t));
    if (t >= 1) onLand?.();
    else raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

/**
 * One looping track. `playing` fades it in from its beginning, or out to a stop; `ducked` (a call is on the
 * line) holds it at `CALL_DUCK` of its volume. The two are separate gains multiplied together, so a
 * call taken during the long fade-in still leaves a quarter of whatever the fade has reached. The
 * track loads on mount, beneath the title menu; if play begins first, the fade-in waits for it, so
 * the music never bursts in partway up.
 */
function Track({
  src,
  volume,
  playing,
  ducked,
}: {
  src: string;
  volume: number;
  playing: boolean;
  ducked: boolean;
}): null {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const voice = useRef<LoopVoice | null>(null);
  const presence = useRef(0);
  const duck = useRef(1);

  // The player's music volume, read through a ref so that moving it never restarts a fade.
  const gain = useMusicGain();
  const gainRef = useRef(gain);

  const apply = useCallback((): void => {
    voice.current?.setVolume(volume * presence.current * duck.current * gainRef.current);
  }, [volume]);

  useEffect(() => {
    gainRef.current = gain;
    apply();
  }, [gain, apply]);

  // Load on mount; a load that failed is tried again each time the track is next due to start or stop.
  useEffect(() => {
    if (buffer) return undefined;
    let live = true;
    void loadLoop(src).then((b) => {
      if (live && b) setBuffer(b);
    });
    return () => {
      live = false;
    };
  }, [src, buffer, playing]);

  useEffect(
    () => () => {
      voice.current?.stop();
      voice.current = null;
      presence.current = 0;
    },
    [],
  );

  useEffect(() => {
    const set = (v: number): void => {
      presence.current = v;
      apply();
    };
    if (!playing) {
      return runFade(presence.current, 0, BACKGROUND_FADE_OUT_MS, set, () => {
        voice.current?.stop();
        voice.current = null; // the next rise starts the track over
      });
    }
    if (!buffer) return undefined;
    voice.current ??= startLoop(buffer);
    apply();
    return runFade(presence.current, 1, BACKGROUND_FADE_IN_MS, set);
  }, [playing, buffer, apply]);

  useEffect(
    () =>
      runFade(duck.current, ducked ? CALL_DUCK : 1, CALL_DUCK_MS, (v) => {
        duck.current = v;
        apply();
      }),
    [ducked, apply],
  );

  return null;
}

/** The main track while `playing`, with the drums over it while the player is also `atAltar`. */
export function BackgroundMusic({
  playing,
  atAltar,
  ducked,
}: {
  playing: boolean;
  atAltar: boolean;
  ducked: boolean;
}): ReactElement {
  return (
    <>
      <Track
        src={BACKGROUND_MUSIC_SRC}
        volume={BACKGROUND_MUSIC_VOLUME}
        playing={playing}
        ducked={ducked}
      />
      <Track
        src={ALTAR_DRUMS_SRC}
        volume={ALTAR_DRUMS_VOLUME}
        playing={playing && atAltar}
        ducked={ducked}
      />
    </>
  );
}
