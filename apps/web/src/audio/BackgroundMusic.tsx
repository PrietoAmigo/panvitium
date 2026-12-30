import { useEffect, useRef, type ReactElement } from 'react';
import { ASSET_BASE } from '../menus/degrade.data.js';
import { fadeVolume } from '../menus/katabasisMusic.js';

/**
 * The game's background music ("The Hollow Vigil"): one looping HTML5 audio element (the same
 * no-new-dependency approach as the title music and the Katabasis score, ADR-014) that plays the
 * whole time the player is in the world above. App decides when that is; the title menu and the
 * descent have music of their own.
 */

export const BACKGROUND_MUSIC_SRC = `${ASSET_BASE}/music/the_hollow_vigil.mp3`;
/** The track at full presence. */
export const BACKGROUND_MUSIC_VOLUME = 0.3;
/** The long rise out of silence, after the title menu and after each Anabasis. */
export const BACKGROUND_FADE_IN_MS = 10_000;
/** The quick fall into silence when a Katabasis is triggered. */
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
 * `playing` fades the track in from its beginning, or out to a stop; `ducked` (a call is on the
 * line) holds it at `CALL_DUCK` of its volume. The two are separate gains multiplied together, so a
 * call taken during the long fade-in still leaves a quarter of whatever the fade has reached.
 */
export function BackgroundMusic({
  playing,
  ducked,
}: {
  playing: boolean;
  ducked: boolean;
}): ReactElement {
  const ref = useRef<HTMLAudioElement>(null);
  const presence = useRef(0);
  const duck = useRef(1);

  const apply = (): void => {
    const el = ref.current;
    if (el) el.volume = BACKGROUND_MUSIC_VOLUME * presence.current * duck.current;
  };

  useEffect(() => {
    const el = ref.current;
    return () => el?.pause();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = (v: number): void => {
      presence.current = v;
      apply();
    };
    if (!playing) {
      return runFade(presence.current, 0, BACKGROUND_FADE_OUT_MS, set, () => {
        el.pause();
        el.currentTime = 0; // the next rise starts the track over
      });
    }
    apply();
    try {
      void el.play()?.catch(() => undefined);
    } catch {
      /* media unsupported (e.g. test env): ignore */
    }
    return runFade(presence.current, 1, BACKGROUND_FADE_IN_MS, set);
  }, [playing]);

  useEffect(
    () =>
      runFade(duck.current, ducked ? CALL_DUCK : 1, CALL_DUCK_MS, (v) => {
        duck.current = v;
        apply();
      }),
    [ducked],
  );

  return <audio ref={ref} src={BACKGROUND_MUSIC_SRC} loop preload="auto" aria-hidden="true" />;
}
