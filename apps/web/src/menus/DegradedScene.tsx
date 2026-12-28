/* DegradedScene — the room backdrop + summoned creatures, rendered through the uniform degradation pass onto a <canvas>. Drop it where
   the CSS `.scene` background used to be; the integrator layers hotspots over
   it (see RoomView).

   Archetype: ROOM VIEW layer (not a PanelShell panel; not a full-screen overlay).
   Presentational + prop-driven: it holds no game state. A `roomId` change plays
   the fade-to-black room transition. */

import { useEffect, useMemo, useReducer, useRef } from 'react';
import { DegradePass, DEFAULT_DEGRADE, spriteArtSize } from './degrade.js';
import type { EngineScene, EngineSprite, SpriteArt, SpriteTint } from './degrade.js';
import type { BoundInvocationVisual, DegradedSceneProps, SceneSprite } from './types.js';

// The composited stage is 16:9 (matches the engine's VW×VH buffer). A bound figure's `height` is a
// fraction of stage height, but the engine sizes sprites by `w` (fraction of stage width) and derives
// the height from the image's natural aspect — so converting needs this ratio plus the natural dims.
const STAGE_ASPECT = 720 / 1280;
// Dark enveloping shadow blur for a levitating figure, as a fraction of stage height (≈230px / 720).
// A large halo: the widest stacked cast wraps well past the silhouette so Morpheus reads as the dark
// focal mass over the altar.
const FLOAT_SHADOW = 0.32;

function frac(pct: string): number {
  return parseFloat(pct) / 100;
}

/** Convert a bound invocation visual into an engine sprite — once its art has decoded (the natural
 *  aspect sets the width that yields the designed `height`). The figure then composites THROUGH the
 *  degradation pass like any other sprite, so it crushes/pixelates with the room, lit by the room's
 *  `tint` when it has one. */
function figureToSprite(
  v: BoundInvocationVisual,
  img: SpriteArt,
  tint: SpriteTint | null,
): EngineSprite | null {
  const size = spriteArtSize(img);
  if (!size) return null;
  const heightFrac = frac(v.height);
  return {
    img,
    x: frac(v.left),
    // Baseline (feet) sits at the bottom of the figure box: its top edge plus its height.
    y: frac(v.top) + heightFrac,
    w: heightFrac * STAGE_ASPECT * (size.w / size.h),
    phase: 0,
    float: v.float === true,
    shadow: v.float ? FLOAT_SHADOW : 0,
    // Bound invocations hold still unless a movement is specified (only `float` today, e.g.
    // Morpheus levitating). Grounded figures sit perfectly still rather than idly bobbing.
    still: v.float !== true,
    // Flat contact/ground shadow under the feet, when the figure requests one (grounded figures).
    // Omitted (not set to undefined) per exactOptionalPropertyTypes when there is no ground shadow.
    ...(v.groundShadow ? { groundShadow: v.groundShadow } : {}),
    // Long directional cast shadow trailing from the feet, when the figure requests one (the
    // Succubus). Omitted (not set to undefined) per exactOptionalPropertyTypes when absent.
    ...(v.shadowCast ? { castShadow: v.shadowCast } : {}),
    // Fire-like aura, when the figure requests one (Erinyes). Omitted (not set to undefined) per
    // exactOptionalPropertyTypes when absent.
    ...(v.fireAura ? { fireAura: v.fireAura } : {}),
    // Crop the figure below a stage-fraction, when requested (Midas behind the Studio table). Omitted
    // (not set to undefined) per exactOptionalPropertyTypes when there is no clip.
    ...(v.clipBottom != null ? { clipBelow: v.clipBottom } : {}),
    // The room's ambient light on the figure (the Invocation Room's amber), when it casts one.
    // Omitted (not set to undefined) per exactOptionalPropertyTypes when absent.
    ...(tint ? { tint } : {}),
  };
}

// Module-level cache of already-decoded images, keyed by url. `useSceneArt` reads it synchronously
// as it renders, so a backdrop that was preloaded (see `preloadImage`) is present on the
// component's FIRST render — the scene composes WITH the plate on its very first frame instead of
// painting one empty (dark) frame first. This is what makes the jumpscare plate appear instantly
// rather than flashing black for a beat while it decodes (it is preloaded the moment the scare arms).
const DECODED_IMAGES = new Map<string, HTMLImageElement>();

/** Preload + decode an image into the module cache ahead of time, so a later `DegradedScene` that
 *  uses it shows it on its first frame (no black flash). Idempotent; safe to call repeatedly. */
export function preloadImage(url: string): void {
  if (!url || cachedArt(url) || typeof Image === 'undefined') return;
  const im = new Image();
  im.onload = (): void => {
    DECODED_IMAGES.set(url, im);
  };
  im.src = url;
}

/** True when `url` is already in the decoded cache, so a `DegradedScene` shows it on its first frame. */
export function isImageDecoded(url: string): boolean {
  return DECODED_IMAGES.has(url);
}

/** Like `preloadImage`, but resolves with the image once it is in the decoded cache (rejects if it
 *  fails), for a caller that composites it into a pass of its own (the first-descent cinematic). */
export function decodeImage(url: string): Promise<HTMLImageElement> {
  const cached = DECODED_IMAGES.get(url);
  if (cached) return Promise.resolve(cached);
  if (typeof Image === 'undefined') return Promise.reject(new Error('Image unavailable'));
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = (): void => {
      DECODED_IMAGES.set(url, im);
      resolve(im);
    };
    im.onerror = (): void => reject(new Error(`failed to load ${url}`));
    im.src = url;
  });
}

// The rooms' own art (see roomArt.ts), held as pixels. A loaded, even `decode()`d, image element is
// only a promise of pixels: the browser decodes it on its first draw, on the main thread (20 to
// 40 ms for a plate, several dropped frames), and may throw the pixels away and do it again later.
// An ImageBitmap is decoded off the main thread, once, and stays decoded.
const PINNED_ART = new Map<string, ImageBitmap>();
const PINNING = new Map<string, Promise<void>>();

/** The art for `url` if it can be drawn right now. */
function cachedArt(url: string): SpriteArt | undefined {
  return PINNED_ART.get(url) ?? DECODED_IMAGES.get(url);
}

async function fetchBitmap(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`failed to load ${url}`);
  return createImageBitmap(await res.blob());
}

/** Load an image and hold its decoded pixels for the rest of the session, so no later draw of it
 *  ever stalls a frame. It costs four bytes per pixel for good (about 6 MB a plate), so it is for
 *  art that is on screen again and again; one-off plates use `preloadImage`. Falls back to a plain
 *  image where bitmaps are unavailable. Idempotent; rejects if the image cannot be loaded. */
export function pinImage(url: string): Promise<void> {
  if (PINNED_ART.has(url)) return Promise.resolve();
  const inFlight = PINNING.get(url);
  if (inFlight) return inFlight;
  const pinning = fetchBitmap(url)
    .then(
      (bitmap) => void PINNED_ART.set(url, bitmap),
      () => decodeImage(url).then(() => undefined),
    )
    .finally(() => PINNING.delete(url));
  PINNING.set(url, pinning);
  return pinning;
}

/** The art for each url: drawable once loaded, `null` if it failed to load, absent while it is still
 *  on its way. Re-renders as each one lands. Whatever is already cached is there on the very render
 *  that first asks for it, so a preloaded plate never costs an empty frame. The map's identity
 *  changes only with its contents, so the scene re-composes exactly when it has something new. */
function useSceneArt(urls: string[]): ReadonlyMap<string, SpriteArt | null> {
  const [landed, onLanded] = useReducer((n: number) => n + 1, 0);
  const failed = useRef(new Set<string>());
  const key = urls.join('|');
  const art = useMemo(() => {
    const map = new Map<string, SpriteArt | null>();
    for (const u of urls) {
      const cached = u ? cachedArt(u) : null;
      if (cached !== undefined) map.set(u, cached);
      else if (failed.current.has(u)) map.set(u, null);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, landed]);
  useEffect(() => {
    let alive = true;
    for (const u of urls) {
      if (!u || cachedArt(u)) continue;
      // Art being pinned is waited for rather than fetched twice.
      (PINNING.get(u) ?? decodeImage(u)).then(
        () => {
          if (alive) onLanded();
        },
        () => {
          failed.current.add(u);
          if (alive) onLanded();
        },
      );
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return art;
}

// Stable empties, so an omitted list doesn't read as a new scene on every render.
const NO_SPRITES: SceneSprite[] = [];
const NO_FIGURES: BoundInvocationVisual[] = [];

export function DegradedScene({
  roomId,
  backdrop,
  sprites = NO_SPRITES,
  figures = NO_FIGURES,
  figureTint = null,
  glows = null,
  settings,
  className,
  paused = false,
}: DegradedSceneProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const passRef = useRef<DegradePass | null>(null);
  const prevRoom = useRef<string | null>(null);
  // The last plate drawn, and the room it belongs to.
  const lastPlate = useRef<{ roomId: string; plate: SpriteArt } | null>(null);

  const urls = useMemo(
    () => [backdrop, ...sprites.map((s) => s.src), ...figures.map((f) => f.src)],
    [backdrop, sprites, figures],
  );
  const art = useSceneArt(urls);

  // Build + start the engine once.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pass = new DegradePass(canvas);
    pass.set({ ...DEFAULT_DEGRADE, ...settings });
    pass.start();
    passRef.current = pass;
    return () => {
      pass.stop();
      passRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hold the pass while the scene is covered; resume (painting a fresh frame at once) when not.
  useEffect(() => {
    const pass = passRef.current;
    if (!pass) return;
    if (paused) pass.stop();
    else pass.start();
  }, [paused]);

  // The glows are sampled by the engine itself, every frame it renders.
  useEffect(() => {
    passRef.current?.setGlows(glows);
  }, [glows]);

  // Push recipe changes.
  useEffect(() => {
    passRef.current?.set({ ...DEFAULT_DEGRADE, ...settings });
  }, [settings]);

  // (Re)compose the scene; a room change animates the fade-to-black curtain.
  useEffect(() => {
    const pass = passRef.current;
    if (!pass) return;
    let bg = art.get(backdrop) ?? null;
    if (bg) lastPlate.current = { roomId, plate: bg };
    // A plate that changes under the player (the phone rings, an acolyte arrives) before its art has
    // loaded: the room keeps the plate it has until then, rather than going dark.
    else if (lastPlate.current?.roomId === roomId) bg = lastPlate.current.plate;
    const engineSprites: EngineSprite[] = sprites
      .map((sp): EngineSprite | null => {
        const img = art.get(sp.src);
        return img ? { img, x: sp.x, y: sp.y, w: sp.w, phase: 0 } : null;
      })
      .filter((sp): sp is EngineSprite => sp !== null);
    // Bound invocation figures composite into the SAME scene buffer as the backdrop, so they pass
    // through the degradation recipe (pixelate / grade / scanlines / grain) at one uniform fidelity.
    const figureSprites: EngineSprite[] = figures
      .map((v): EngineSprite | null => {
        const img = art.get(v.src);
        return img ? figureToSprite(v, img, figureTint) : null;
      })
      .filter((sp): sp is EngineSprite => sp !== null);
    const focalVignette = Math.max(0, ...figures.map((v) => v.vignette ?? 0));
    const scene: EngineScene = {
      bg,
      sprites: [...engineSprites, ...figureSprites],
      focalVignette,
      loading: urls.some((u) => !art.has(u)),
    };
    const animate = prevRoom.current !== null && prevRoom.current !== roomId;
    prevRoom.current = roomId;
    pass.setScene(scene, animate);
  }, [roomId, backdrop, sprites, figures, figureTint, urls, art]);

  return (
    <canvas
      ref={canvasRef}
      className={'scene-canvas' + (className ? ' ' + className : '')}
      aria-hidden="true"
    />
  );
}
