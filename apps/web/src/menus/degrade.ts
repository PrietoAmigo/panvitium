/* =============================================================================
   Panvitium — the Degradation Pass (framework-free engine)
   -----------------------------------------------------------------------------
   The game's "defining constraint" (01-vision-and-core-loop.md §"Visual and
   tonal identity"): every diegetic element — room plates, baked props, summoned
   creatures — passes through ONE uniform recipe so the whole frame reads at a
   single fidelity. The grimoire UI (menus, HUD, hotspots) lives OUTSIDE this
   pass and stays crisp.

   The recipe, in order, runs inside `render()`:
     1. Composite the live scene (backdrop + animated sprites + the glows crisp
        chrome casts into the room) into a small
        low-resolution buffer  ........................  PIXELATION (block size)
     2. Tone curve — crush blacks, lift floor, add contrast  ......  THE GRADE
     3. Quantise each channel to N steps (optional Bayer dither)  .  COLOUR CRUSH
     4. Blend toward the candle/blood/gold grimoire palette  ......  THE GRADE
     5. Per-frame grain + candlelight flicker  ...................  CURSED CD-ROM
     6. Upscale nearest-neighbour, then scanlines + RGB shift + vignette
     7. Fade-to-black curtain for room changes (see `setScene`)

   Because pixelation happens FIRST, all the per-pixel work runs on the tiny
   buffer (~320x180), so the whole pass is cheap enough to animate.

   This module is pure TypeScript with no framework dependency — it manipulates a
   <canvas> directly. The React `DegradedScene` wrapper owns its lifecycle.
   ========================================================================== */

/** The full degradation recipe. Every knob the pass exposes. */
export interface DegradeSettings {
  /** Master switch. When false the scene renders un-degraded (the source plate). */
  enabled: boolean;
  /** Pixel block size — display px per source block. Higher = chunkier. */
  block: number;
  /** Colour steps per channel (posterise). Lower = harsher crush. */
  levels: number;
  /** Ordered Bayer dither before quantisation — softens banding at low `levels`. */
  dither: boolean;
  /** 0..1 blend toward the grimoire palette ramp (void → blood → ember → gold). */
  grade: number;
  /** Tone-curve contrast about mid-grey. */
  contrast: number;
  /** Black-crush amount — pushes shadows toward the deep void. */
  black: number;
  /** Vignette strength 0..1. */
  vignette: number;
  /** Per-frame grain amplitude (~0..0.3). */
  grain: number;
  /** Candlelight brightness flicker (~0..0.4). */
  flicker: number;
  /** Scanline darkness 0..0.5. */
  scanlines: number;
  /** Chromatic-aberration / RGB shift in px. */
  aberration: number;
  /** Render cadence. Lower reads as more degraded/VHS. */
  fps: number;
  /** Sprites pass through the SAME downsample as the backdrop (uniform fidelity).
      Set false only to demonstrate the mismatched-fidelity failure mode. */
  uniform: boolean;
  /** Creature idle motion (gentle bob + breathe) composited before the pass. */
  bob: boolean;
  /** Fausto-curse "Vertigo" target intensity 0..1. 0 = no curse; the pass eases the applied value
      toward this every frame, so toggling the flag fades the effect in/out (~0.7s) rather than
      snapping. Presentation-only — it reads off `flagFaustoCurse`, never the sim/RNG/save. */
  curseVertigo: number;
  /** Desidia fast-forward target intensity 0..1. 0 = clean; set to 1 while Desidia is active. Like
      `curseVertigo`, the pass eases the applied value toward this every frame (~0.7s), so toggling the
      Desidia vessel fades the VHS "tape shuttled forward" layer (snow, tracking lines, torn-line
      jitter, dropout speckle) in/out rather than snapping it. Presentation-only — it reads off
      `desidiaActive`, never the sim/RNG/save. */
  ffw: number;
  /** Author-side strength dial (0..1) scaling every fast-forward sub-effect. 0.35 is the tuned value;
      the effect sits UNDER the existing degradation grain, not replacing it. */
  ffwStrength: number;
  /** Honour `prefers-reduced-motion: reduce`. When set, the Vertigo layer drops the vestibular
      sub-effects (sway / zoom / double-vision / pulse) and keeps only a steady tunnel vignette, and
      the fast-forward layer drops ALL of its sub-effects (the room simply does not shuttle) — so
      neither effect induces motion sickness. */
  reducedMotion: boolean;
}

/**
 * The current shipped recipe — the "Cursed CD-ROM" preset dialled in design.
 * Spread over any partial override the integrator passes.
 */
export const DEFAULT_DEGRADE: DegradeSettings = {
  enabled: true,
  block: 3,
  levels: 6,
  dither: true,
  grade: 0.12,
  contrast: 1.2,
  black: 0.08,
  vignette: 0.1,
  grain: 0.03,
  flicker: 0.06,
  scanlines: 0.25,
  aberration: 1,
  fps: 24,
  uniform: true,
  bob: true,
  curseVertigo: 0,
  ffw: 0,
  ffwStrength: 0.35,
  reducedMotion: false,
};

/** A photographic colour filter laid over a sprite's own pixels, like a gel over the lens (an amber
    warming filter, say): each channel is multiplied toward `rgb` by `density`, then the pixel is
    rescaled to its original luminance, so the figure takes on the colour of the room's light
    without darkening. Filtered once per art and cached, so it costs nothing per frame. */
export interface SpriteTint {
  /** Filter colour, 0..255 per channel. */
  rgb: readonly [number, number, number];
  /** Filter strength 0..1: 0 leaves the art untouched, 1 is the full multiply. */
  density: number;
}

/** Run `tint` over RGBA pixels in place (see `SpriteTint`). Alpha is never touched and fully
    transparent pixels are skipped. Luminance uses the same weights as the pass's palette grade. */
export function applySpriteTint(d: Uint8ClampedArray, tint: SpriteTint): void {
  const k = Math.max(0, Math.min(1, tint.density));
  if (k === 0) return;
  const fr = 1 - k + (k * tint.rgb[0]) / 255;
  const fg = 1 - k + (k * tint.rgb[1]) / 255;
  const fb = 1 - k + (k * tint.rgb[2]) / 255;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i]!;
    const g = d[i + 1]!;
    const b = d[i + 2]!;
    const tr = r * fr;
    const tg = g * fg;
    const tb = b * fb;
    const tl = 0.299 * tr + 0.587 * tg + 0.114 * tb;
    const keep = tl > 0 ? (0.299 * r + 0.587 * g + 0.114 * b) / tl : 1;
    // Uint8ClampedArray rounds and clamps, so a highlight lifted past 255 saturates cleanly.
    d[i] = tr * keep;
    d[i + 1] = tg * keep;
    d[i + 2] = tb * keep;
  }
}

/** Art the engine draws (a backdrop plate or a sprite): an image, a bitmap already decoded to
    pixels (the rooms' art, see `pinImage`), or a canvas painted ahead of time (the first-descent
    cinematic's pre-baked dissolve frames, which skip an encode/decode round trip per frame). */
export type SpriteArt = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

/** The art's pixel size, or null while it has nothing to draw (an image not yet decoded, an empty
    canvas). */
export function spriteArtSize(art: SpriteArt): { w: number; h: number } | null {
  if (art instanceof HTMLImageElement) {
    return art.complete && art.naturalWidth > 0
      ? { w: art.naturalWidth, h: art.naturalHeight }
      : null;
  }
  return art.width > 0 && art.height > 0 ? { w: art.width, h: art.height } : null;
}

/** A diegetic sprite the engine composites into the scene before degrading. */
export interface EngineSprite {
  img: SpriteArt;
  /** Centre X, fraction of width 0..1. */
  x: number;
  /** Baseline (feet) Y, fraction of height 0..1. */
  y: number;
  /** Width, fraction of stage width 0..1. */
  w: number;
  /** Animation phase offset (radians) so multiple sprites don't bob in lockstep. */
  phase: number;
  /** Levitating-trance treatment (bound invocations): slower, larger float + slight roll, and a
      dark enveloping drop-shadow. Composited BEFORE the pass, so it degrades with the frame. The
      float is dropped under `reducedMotion`; the shadow stays. */
  float?: boolean;
  /** Hold completely still — suppress the idle bob/breathe (and any float). Bound invocations are
      still by default unless a movement is specified (e.g. Morpheus `float`); set this to opt a
      grounded figure out of the ambient idle motion entirely. */
  still?: boolean;
  /** Hide the figure below this stage-fraction (0..1). The figure (and its enveloping shadow) is
      clipped at the line in the same scene buffer, so the cut downsamples/pixelates uniformly with
      the frame — used to crop a figure behind a foreground prop. Omit for no clip. */
  clipBelow?: number;
  /** Fire-like aura strength (0..1; 0 / omitted = none). Flickering ember → flame → core casts off
      the silhouette, each lifted upward so the flames lick above the figure, plus a warm light spill
      behind it — all drawn BEHIND the figure (additively) in the scene buffer, so they crush/pixelate
      with the frame and honour `clipBelow`. Independent of `still`: the figure holds still while the
      flames flicker; under `reducedMotion` the flames freeze at a steady mid intensity. */
  fireAura?: number;
  /** Dark enveloping shadow — the widest cast's blur as a fraction of stage height (0 / omitted =
      none). Several stacked black casts off the silhouette build the halo that wraps the figure;
      drawn into the same buffer as the figure, so it crushes and pixelates uniformly with the rest. */
  shadow?: number;
  /** Flat contact/ground shadow — ink alpha (0..1) of a soft dark pool drawn on the floor at the
      figure's baseline (0 / omitted = none). A grounded figure's cast from an overhead light: a
      squashed ellipse pinned to the ground (it does NOT bob with the figure), drawn into the scene
      buffer so it crushes/pixelates with the frame. Distinct from `shadow` (the enveloping halo). */
  groundShadow?: number;
  /** Long directional cast shadow — a soft, blurred ellipse trailing from the figure's feet across
      the floor (0 / omitted = none). Unlike `groundShadow`'s centred pool, it is offset and tilted
      from the baseline so the figure reads as casting a long shadow from a low side light. Lengths
      are stage fractions; the ellipse is densest toward the feet end and tapers to nothing. Pinned
      to the ground (does NOT bob), drawn into the scene buffer so it crushes/pixelates with the frame. */
  castShadow?: {
    /** Ellipse centre, stage fractions, relative to the baseline anchor (`x`, `y`). */
    offset: { x: number; y: number };
    /** Major-axis length, fraction of stage width. */
    length: number;
    /** Minor-axis length, fraction of stage height. */
    thickness: number;
    /** Rotation in degrees (0 = horizontal). */
    angle: number;
    /** Peak ink alpha (0..1) at the dense (feet) end. */
    ink: number;
  };
  /** Colour filter over the sprite's own pixels: the room's ambient light on a bound figure (see
      `SpriteTint`). Shadows and auras are cast from the silhouette, so they are unaffected. Omit
      for the art as drawn. */
  tint?: SpriteTint;
}

/**
 * Light that crisp chrome over the canvas casts into the room: the altar sigil's glow and aura,
 * STATUS QUO's line and bloom. The chrome itself stays crisp DOM above the canvas; its glow is
 * drawn into the scene buffer after the sprites, so the pass pixelates, crushes and grains it with
 * the room. Positions and boxes are stage fractions (x and w of the width, y and h of the height);
 * a shadow's blur is a fraction of the stage width, so a glow keeps its proportions in any buffer.
 */
export type EngineGlow = EngineGlowSilhouette | EngineGlowBar | EngineGlowEllipse;

/** One drop-shadow of a glowing shape: blur radius (stage-width fraction) and CSS colour. */
export interface EngineGlowShadow {
  blur: number;
  color: string;
}

/** Gradient stops: offset 0..1 and CSS colour. */
export type EngineGlowStops = readonly (readonly [number, string])[];

/** An image's silhouette, tinted `fill`, then its shadows chained as CSS chains drop-shadows. */
export interface EngineGlowSilhouette {
  kind: 'silhouette';
  img: CanvasImageSource;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  shadows: readonly EngineGlowShadow[];
  alpha: number;
}

/** A horizontal bar filled with a left-to-right gradient, its shadows chained the same way. */
export interface EngineGlowBar {
  kind: 'bar';
  x: number;
  y: number;
  w: number;
  h: number;
  stops: EngineGlowStops;
  shadows: readonly EngineGlowShadow[];
  alpha: number;
}

/** A radial gradient filling the ellipse inscribed in its box (CSS `closest-side`). */
export interface EngineGlowEllipse {
  kind: 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
  stops: EngineGlowStops;
  alpha: number;
}

/** Where the engine reads the glows each frame (it samples live DOM state, see `setGlows`). */
export type EngineGlowSource = () => readonly EngineGlow[];

const NO_GLOWS: EngineGlowSource = () => [];

/** A composed scene: one backdrop plate + any sprites. */
export interface EngineScene {
  bg: SpriteArt | null;
  sprites: EngineSprite[];
  /** Some of the scene's art is still loading: a closed room-change curtain stays closed on it
      until the scene is sent again without this, rather than opening on a half-drawn room. */
  loading?: boolean;
  /** Focal-vignette ink alpha (0..1): darkens the room edges so a bound figure reads as the light
      source. Drawn between the backdrop and the sprites, BEFORE the pass — so it degrades too. */
  focalVignette?: number;
}

type Phase = 'idle' | 'out' | 'in';
type Stops = ReadonlyArray<readonly [number, number, number, number]>;

const VW = 1280;
const VH = 720;

// Grimoire palette ramp, indexed by luminance 0..1: void black → blood-black →
// blood → ember → candle → gold-leaf / parchment highlight.
const PALETTE_STOPS: Stops = [
  [0.0, 0x0a, 0x08, 0x07],
  [0.16, 0x21, 0x0c, 0x0a],
  [0.36, 0x6b, 0x12, 0x15],
  [0.58, 0xa8, 0x47, 0x20],
  [0.78, 0xe2, 0x9a, 0x38],
  [1.0, 0xe9, 0xda, 0xb6],
];

// 4x4 ordered Bayer matrix, normalised to ~ -0.5..0.5. Exported for the Exstinctio transit, which
// orders its extinction by the same dither so the dying light breaks up in the pass's own pattern.
export const BAYER: readonly number[] = (() => {
  const m = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const out: number[] = new Array(16);
  for (let y = 0; y < 4; y++) {
    const row = m[y]!;
    for (let x = 0; x < 4; x++) out[y * 4 + x] = row[x]! / 16 - 0.5;
  }
  return out;
})();

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function buildPaletteLUT(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const l = i / 255;
    let s = 0;
    while (s < PALETTE_STOPS.length - 2 && l > PALETTE_STOPS[s + 1]![0]) s++;
    const a = PALETTE_STOPS[s]!;
    const b = PALETTE_STOPS[s + 1]!;
    const t = (l - a[0]) / (b[0] - a[0] || 1);
    lut[i * 3] = lerp(a[1], b[1], t);
    lut[i * 3 + 1] = lerp(a[2], b[2], t);
    lut[i * 3 + 2] = lerp(a[3], b[3], t);
  }
  return lut;
}

/** The grimoire ramp as a 256-entry RGB lookup by luminance (`PAL_LUT[l * 3 + c]`). Exported for the
    Exstinctio transit, which grades its surviving light toward the same ramp. */
export const PAL_LUT: Uint8ClampedArray = buildPaletteLUT();

// The fire aura's casts, back to front: colour, peak alpha, blur (fraction of stage height), upward
// lift and sideways sway (fractions of stage height), flicker frequency and phase.
const FIRE_AURA_LAYERS: readonly {
  r: number;
  g: number;
  b: number;
  a: number;
  blur: number;
  lift: number;
  sway: number;
  f: number;
  p: number;
}[] = [
  { r: 150, g: 24, b: 8, a: 0.55, blur: 0.075, lift: 0.03, sway: 0.006, f: 2.1, p: 0 },
  { r: 225, g: 80, b: 18, a: 0.5, blur: 0.04, lift: 0.018, sway: 0.004, f: 3.7, p: 1.3 },
  { r: 255, g: 150, b: 50, a: 0.35, blur: 0.016, lift: 0.008, sway: 0.002, f: 5.3, p: 2.6 },
  { r: 235, g: 95, b: 22, a: 0.4, blur: 0.025, lift: 0.05, sway: 0.012, f: 4.4, p: 3.9 },
  { r: 210, g: 60, b: 14, a: 0.35, blur: 0.03, lift: 0.07, sway: 0.016, f: 3.2, p: 5.1 },
];

export class DegradePass {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly crisp: HTMLCanvasElement;
  private readonly cctx: CanvasRenderingContext2D;
  private readonly low: HTMLCanvasElement;
  private readonly lctx: CanvasRenderingContext2D;
  // Reusable full-res scratch canvas for the Fausto-curse "Vertigo" layer (snapshot the finished
  // frame, then redraw it swayed / doubled). Allocated once; only touched while the curse is active.
  private readonly tmp: HTMLCanvasElement;
  private readonly tctx: CanvasRenderingContext2D;
  // Second full-res scratch canvas for the Desidia fast-forward layer: every displacement samples a
  // stable snapshot of the finished frame from here so reads don't fight writes (`tmp` is _dizzy's).
  private readonly tmp2: HTMLCanvasElement;
  private readonly t2ctx: CanvasRenderingContext2D;
  // Low-res (256x144 = VW/5 x VH/5) buffer the fast-forward white-noise field is regenerated into
  // each frame, then upscaled nearest-neighbour over the picture — the small size IS the snow's 5px
  // blocks (do not change it). `_noiseData` is reused so the field isn't reallocated every frame.
  private readonly noise: HTMLCanvasElement;
  private readonly nctx: CanvasRenderingContext2D;
  private readonly _noiseData: ImageData;
  // Two scratch layers for a glow's chained shadows: each shadow is cast from the shape plus the
  // shadows before it, ping-ponging between the two. They grow to the largest glow drawn.
  private readonly glowA: HTMLCanvasElement;
  private readonly gactx: CanvasRenderingContext2D;
  private readonly glowB: HTMLCanvasElement;
  private readonly gbctx: CanvasRenderingContext2D;

  private s: DegradeSettings = { ...DEFAULT_DEGRADE };
  private scene: EngineScene = { bg: null, sprites: [] };

  // Room-change transition: fade out to black, swap, fade back in.
  private _fade = 0; // 0 = clear, 1 = full black
  private _phase: Phase = 'idle';
  private _pending: EngineScene | null = null;

  private _lastBlock = -1;
  private _t0 = performance.now();
  private _lastT = performance.now();
  private _prev = 0;
  private _acc = 0;
  private _raf: number | null = null;

  // Eased curse intensity 0..1 — animation state, NOT a setting. Ramps toward `s.curseVertigo` each
  // rendered frame so the effect fades in/out rather than snapping when the flag flips.
  private _curse = 0;
  // Eased fast-forward intensity 0..1 — animation state, NOT a setting. Ramps toward `s.ffw` each
  // rendered frame (same ~0.7s cadence as `_curse`) so the Desidia VHS layer fades in/out.
  private _ffw = 0;

  // The glows crisp chrome casts into the room, read every rendered frame.
  private _glows: EngineGlowSource = NO_GLOWS;

  // Each tinted sprite's art, filtered once and kept per image with the tint it was filtered by.
  private readonly _tinted = new WeakMap<SpriteArt, { tint: SpriteTint; art: CanvasImageSource }>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.width = VW;
    canvas.height = VH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('DegradePass: 2D context unavailable');
    this.ctx = ctx;

    this.crisp = document.createElement('canvas');
    this.crisp.width = VW;
    this.crisp.height = VH;
    this.cctx = this.crisp.getContext('2d')!;

    this.low = document.createElement('canvas');
    this.lctx = this.low.getContext('2d')!;

    this.tmp = document.createElement('canvas');
    this.tmp.width = VW;
    this.tmp.height = VH;
    this.tctx = this.tmp.getContext('2d')!;

    this.tmp2 = document.createElement('canvas');
    this.tmp2.width = VW;
    this.tmp2.height = VH;
    this.t2ctx = this.tmp2.getContext('2d')!;

    this.noise = document.createElement('canvas');
    this.noise.width = Math.round(VW / 5);
    this.noise.height = Math.round(VH / 5);
    this.nctx = this.noise.getContext('2d')!;
    this._noiseData = this.nctx.createImageData(this.noise.width, this.noise.height);

    this.glowA = document.createElement('canvas');
    this.gactx = this.glowA.getContext('2d')!;
    this.glowB = document.createElement('canvas');
    this.gbctx = this.glowB.getContext('2d')!;
  }

  /** Merge a partial recipe and repaint a frame immediately. */
  set(partial: Partial<DegradeSettings>): void {
    Object.assign(this.s, partial);
    this.renderSafe();
  }

  /**
   * Swap the composed scene. When `animate` is true and a scene is already
   * showing, the current room fades out to black, the scene swaps at full
   * black, then fades back in — the room-change curtain. It stays at full black
   * while the scene it is to reveal is still `loading`.
   */
  setScene(scene: EngineScene, animate: boolean): void {
    if (animate && this.scene.bg) {
      this._pending = scene;
      this._phase = 'out';
    } else if (this._phase === 'out') {
      // A curtain is closing: refresh what it will reveal instead of cutting it short (a re-render
      // mid-fade re-sends the same room without `animate`).
      this._pending = scene;
    } else {
      // Idle, or a curtain already opening on this room: show it now; the opening keeps fading.
      this.scene = scene;
    }
    this.renderSafe();
  }

  /**
   * Set where the glows come from, or `null` for none. The source is called on every rendered
   * frame, so it can sample the live state of the chrome that casts them (its CSS animations,
   * transitions and fades) and the glow follows at the pass's own cadence.
   */
  setGlows(source: EngineGlowSource | null): void {
    this._glows = source ?? NO_GLOWS;
    this.renderSafe();
  }

  /** Paint one frame now, even if the rAF loop is throttled (backgrounded tab). */
  renderSafe(): void {
    try {
      this.render(performance.now());
    } catch {
      /* images may not be decoded yet; the loop catches up */
    }
  }

  start(): void {
    this.renderSafe();
    if (this._raf === null) this._raf = requestAnimationFrame(this._loop);
  }

  stop(): void {
    if (this._raf !== null) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  private _loop = (now: number): void => {
    this._raf = requestAnimationFrame(this._loop);
    const fps = Math.max(4, this.s.fps);
    const interval = 1000 / fps;
    this._acc += now - (this._prev || now);
    this._prev = now;
    if (this._acc < interval) return;
    this._acc = Math.min(this._acc - interval, interval);
    this.render(now);
  };

  /** `img` with `tint` laid over it (see `SpriteTint`), filtered on first use and cached until the
      sprite asks for another tint. Falls back to the art as drawn if its pixels can't be read. */
  private _tintedArt(
    img: SpriteArt,
    size: { w: number; h: number },
    tint: SpriteTint,
  ): CanvasImageSource {
    const hit = this._tinted.get(img);
    if (hit && hit.tint === tint) return hit.art;
    let art: CanvasImageSource = img;
    const c = document.createElement('canvas');
    c.width = size.w;
    c.height = size.h;
    const cx = c.getContext('2d');
    if (cx) {
      try {
        cx.drawImage(img, 0, 0);
        const px = cx.getImageData(0, 0, c.width, c.height);
        applySpriteTint(px.data, tint);
        cx.putImageData(px, 0, 0);
        art = c;
      } catch {
        /* a tainted (cross-origin) image can't be read back; it draws untinted */
      }
    }
    this._tinted.set(img, { tint, art });
    return art;
  }

  private _ensureLow(): void {
    const block = Math.max(1, Math.round(this.s.block));
    if (block === this._lastBlock) return;
    this._lastBlock = block;
    this.low.width = Math.max(2, Math.round(VW / block));
    this.low.height = Math.max(2, Math.round(VH / block));
  }

  private _drawScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scene: EngineScene,
    t: number,
    withSprites: boolean,
  ): void {
    ctx.clearRect(0, 0, w, h);
    if (scene.bg && spriteArtSize(scene.bg)) {
      ctx.drawImage(scene.bg, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#0a0807';
      ctx.fillRect(0, 0, w, h);
    }
    // Focal vignette — dim the room around a bound figure so it reads as the light source. Drawn
    // before the sprites (which sit ON the light) and before the pass, so it crushes with the frame.
    if (scene.focalVignette && scene.focalVignette > 0) {
      const a = scene.focalVignette;
      const g = ctx.createRadialGradient(
        0.49 * w,
        0.44 * h,
        0.18 * w,
        0.49 * w,
        0.44 * h,
        0.72 * w,
      );
      g.addColorStop(0, 'rgba(2,1,1,0)');
      g.addColorStop(0.36, 'rgba(2,1,1,0)');
      g.addColorStop(1, `rgba(2,1,1,${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (!withSprites) return;
    for (const sp of scene.sprites) {
      const img = sp.img;
      const size = spriteArtSize(img);
      if (!size) continue;
      const drawW = sp.w * w;
      const drawH = drawW * (size.h / size.w);
      // Idle motion so a sprite animates THROUGH the pass. A bound figure (`float`) levitates on a
      // slower, larger cadence with a faint roll; ordinary creatures get the gentle bob/breathe.
      const floatStill = sp.float === true && this.s.reducedMotion;
      const motion = this.s.bob && !floatStill && sp.still !== true;
      let bob = 0;
      let breathe = 1;
      let roll = 0;
      if (motion && sp.float) {
        bob = Math.sin(t * 0.97 + sp.phase) * 0.016 * h;
        breathe = 1 + Math.sin(t * 0.8 + sp.phase) * 0.01;
        roll = Math.sin(t * 0.5 + sp.phase) * 0.01;
      } else if (motion) {
        bob = Math.sin(t * 1.6 + sp.phase) * 0.006 * h;
        breathe = 1 + Math.sin(t * 1.1 + sp.phase) * 0.012;
      }
      const cx = sp.x * w;
      const baseY = sp.y * h + bob;
      const dw = drawW * breathe;
      const dh = drawH * breathe;
      const dx = cx - dw / 2;
      const dy = baseY - dh;
      // The figure as drawn, through the room's colour filter when it carries one.
      const art = sp.tint && sp.tint.density > 0 ? this._tintedArt(img, size, sp.tint) : img;
      // Flat contact/ground shadow — a soft dark pool pinned to the floor at the figure's baseline
      // (the cast of an overhead light). Drawn BEFORE the figure so the feet sit ON it, and off the
      // UN-bobbed baseline (sp.y, not baseY) so it stays put on the ground while the figure moves.
      // A circular gradient squashed flat into a ground ellipse; lives in the scene buffer, so it
      // crushes/pixelates with the frame. Distinct from the enveloping `shadow` halo.
      if (sp.groundShadow && sp.groundShadow > 0) {
        const a = sp.groundShadow;
        const rx = dw * 0.081; // a tight pool, a touch wider than the figure's stance
        const ry = rx * 0.18; // squashed flat onto the floor
        const gcy = sp.y * h - ry * 0.2 - dh * 0.03; // tuck just under the feet, raised slightly
        ctx.save();
        ctx.translate(cx, gcy);
        ctx.scale(1, ry / rx);
        const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        pool.addColorStop(0, `rgba(0,0,0,${a})`);
        pool.addColorStop(0.5, `rgba(0,0,0,${a * 0.5})`);
        pool.addColorStop(0.82, `rgba(0,0,0,${a * 0.14})`);
        pool.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Long directional cast shadow — a soft ellipse trailing from the feet across the floor (the
      // Succubus). Offset and tilted from the baseline anchor, denser toward the feet end and tapering
      // to nothing along its length, so the figure reads as casting a long shadow from a low side
      // light. Drawn BEFORE the figure (she stands on it) and off the UN-bobbed baseline (sp.y) so it
      // stays pinned to the ground. Lives in the scene buffer, so it crushes/pixelates with the frame.
      if (sp.castShadow) {
        const cs = sp.castShadow;
        const scx = (sp.x + cs.offset.x) * w;
        const scy = (sp.y + cs.offset.y) * h;
        const hw = (cs.length * w) / 2; // half major axis (along stage width)
        const hh = (cs.thickness * h) / 2; // half minor axis (along stage height)
        ctx.save();
        // Soft edge — the design's ~5px blur at its 980px-wide stage, scaled to this buffer's width so
        // it reads the same at any resolution (and downsamples through the pass). Restored with save().
        ctx.filter = `blur(${(5 * w) / 980}px)`;
        ctx.translate(scx, scy);
        ctx.rotate((cs.angle * Math.PI) / 180);
        ctx.scale(1, hh / hw); // squash the circular gradient into the long ground ellipse
        // Gradient origin shifted toward the feet end (the dense side), matching the design's
        // `radial-gradient(ellipse at 74% 50%, …)`: peak ink at the feet, fading out along the trail.
        const gx = 0.48 * hw;
        const grad = ctx.createRadialGradient(gx, 0, 0, gx, 0, 1.48 * hw);
        grad.addColorStop(0, `rgba(0,0,0,${0.95 * cs.ink})`);
        grad.addColorStop(0.28, `rgba(0,0,0,${0.6 * cs.ink})`);
        grad.addColorStop(0.54, `rgba(0,0,0,${0.28 * cs.ink})`);
        grad.addColorStop(0.8, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-1.5 * hw, -1.5 * hw, 3 * hw, 3 * hw);
        ctx.restore();
      }
      ctx.save();
      if (roll) {
        const my = baseY - dh / 2;
        ctx.translate(cx, my);
        ctx.rotate(roll);
        ctx.translate(-cx, -my);
      }
      // Crop the figure below a stage-fraction (Midas behind the Studio table). Clips the figure and
      // its enveloping shadow at the line in this same scene buffer, so the cut crushes/pixelates
      // uniformly with the frame. Clipped figures carry no `float`, so there is no `roll` to skew the
      // cut — it reads as a clean horizontal table-edge line at clipBelow*h.
      if (sp.clipBelow != null) {
        ctx.beginPath();
        ctx.rect(0, 0, w, sp.clipBelow * h);
        ctx.clip();
      }
      if (sp.fireAura && sp.fireAura > 0) {
        this._drawFireAura(ctx, img, dx, dy, dw, dh, h, t, Math.min(1, sp.fireAura));
      }
      // Enveloping shadow — a very large dark blob drawn BEHIND the figure (so it darkens the altar
      // around Morpheus), plus a few stacked black casts off the silhouette for a tight rim. Both
      // live in the scene buffer, so they crush/pixelate with the frame, and stay distinct from the
      // room's focal vignette (which dims the whole altar). The blob is sized off the figure, so it
      // scales with it; a single soft cast alone washes out against the dark plate.
      if (sp.shadow && sp.shadow > 0) {
        const ccx = cx;
        const ccy = baseY - dh / 2;
        const rx = dw * 2.0; // very large — envelops well beyond the figure
        const ry = dh * 1.35;
        ctx.save();
        ctx.translate(ccx, ccy);
        ctx.scale(rx / ry, 1); // squash the circular gradient into the figure's tall ellipse
        // A continuous falloff — densest at the core, fading the whole way out to fully transparent
        // at the rim, so the blob has no hard edge and reads as a soft halo (not a flat disc).
        const blob = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
        blob.addColorStop(0, 'rgba(0,0,0,0.95)');
        blob.addColorStop(0.2, 'rgba(0,0,0,0.78)');
        blob.addColorStop(0.45, 'rgba(0,0,0,0.5)');
        blob.addColorStop(0.7, 'rgba(0,0,0,0.22)');
        blob.addColorStop(0.88, 'rgba(0,0,0,0.07)');
        blob.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = blob;
        ctx.beginPath();
        ctx.arc(0, 0, ry, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.shadowColor = 'rgba(0,0,0,1)';
        ctx.shadowOffsetY = 0.015 * h;
        for (const f of [1, 0.6, 0.35]) {
          ctx.shadowBlur = sp.shadow * h * f;
          ctx.drawImage(art, dx, dy, dw, dh);
        }
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.drawImage(art, dx, dy, dw, dh);
      ctx.restore();
    }
    // The light crisp chrome casts into the room rides over the figures, inside the same buffer.
    for (const g of this._glows()) {
      if (g.alpha <= 0.001) continue;
      if (g.kind === 'ellipse') this._drawGlowEllipse(ctx, w, h, g);
      else this._drawGlowShape(ctx, w, h, g);
    }
  }

  /**
   * The fire-like aura behind a figure (Erinyes): a warm light spill, then stacked coloured casts of
   * the silhouette — deep ember (wide), flame (mid), hot core (tight) and two loose tongues — each
   * lifted upward and swaying a touch so the flames lick above her. Only the casts land: the source
   * image is drawn off-buffer and its shadow offset back onto the figure. Drawn additively
   * ('lighter') so it reads as light, not paint; the alphas are kept low so the stack never
   * blows out to white. Flicker is a sum of sines (no RNG); reduced motion
   * freezes it. Shadow offsets ignore the ctx transform, so this assumes an un-rolled figure (any
   * figure with an aura carries no `float`).
   */
  private _drawFireAura(
    ctx: CanvasRenderingContext2D,
    img: SpriteArt,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    h: number,
    t: number,
    k: number,
  ): void {
    const still = this.s.reducedMotion;
    const flick = (f: number, p: number): number =>
      still ? 0.5 : 0.5 + 0.25 * Math.sin(t * f + p) + 0.25 * Math.sin(t * f * 2.3 + p * 1.7);
    const far = dx + dw + 4 * dh; // off-buffer source; only its cast lands back on the figure
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Warm spill on the wall behind her — a tall soft ellipse, breathing with the flames.
    const cx = dx + dw / 2;
    const cy = dy + dh * 0.42;
    const r = dh * 0.4;
    const a0 = 0.22 * k * (0.8 + 0.4 * flick(3.1, 0));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1.6);
    const spill = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    spill.addColorStop(0, `rgba(200,70,20,${a0})`);
    spill.addColorStop(0.5, `rgba(120,30,10,${a0 * 0.45})`);
    spill.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spill;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
    for (const L of FIRE_AURA_LAYERS) {
      const fl = flick(L.f, L.p);
      const a = Math.min(1, L.a * k * (0.6 + 0.8 * fl));
      ctx.shadowColor = `rgba(${L.r},${L.g},${L.b},${a})`;
      ctx.shadowBlur = L.blur * h * (0.85 + 0.3 * fl);
      ctx.shadowOffsetX = far + (still ? 0 : Math.sin(t * L.f * 0.7 + L.p) * L.sway * h);
      ctx.shadowOffsetY = -L.lift * h * (0.7 + 0.6 * fl);
      ctx.drawImage(img, dx - far, dy, dw, dh);
    }
    ctx.restore();
  }

  private _drawGlowEllipse(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    g: EngineGlowEllipse,
  ): void {
    const rx = (g.w * w) / 2;
    const ry = (g.h * h) / 2;
    if (rx < 0.5 || ry < 0.5) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, g.alpha);
    ctx.translate(g.x * w, g.y * h);
    ctx.scale(rx, ry);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, color] of g.stops) grad.addColorStop(at, color);
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  /**
   * A silhouette or a bar with its shadows chained as CSS chains drop-shadows: the shape goes into
   * one scratch layer, then each shadow is cast from that layer into the other (shadow plus the
   * layer on top), ping-ponging, and the result lands in the scene. A shadow of blur b is a
   * Gaussian of sigma b/2 here as in CSS, so 1.5b of margin per shadow holds the chain.
   */
  private _drawGlowShape(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    g: EngineGlowSilhouette | EngineGlowBar,
  ): void {
    const gw = g.w * w;
    const gh = g.h * h;
    if (gw < 0.5 || gh <= 0) return;
    const blurs = g.shadows.map((sh) => sh.blur * w);
    const m = Math.ceil(blurs.reduce((sum, b) => sum + b * 1.5, 0)) + 2;
    const cw = Math.ceil(gw) + m * 2;
    const ch = Math.ceil(gh) + m * 2;
    for (const c of [this.glowA, this.glowB]) {
      if (cw > c.width || ch > c.height) {
        c.width = Math.max(cw, c.width);
        c.height = Math.max(ch, c.height);
      }
    }

    // 1. The shape: the image's silhouette tinted with `fill`, or the gradient bar.
    let src = this.gactx;
    let dst = this.gbctx;
    src.clearRect(0, 0, cw, ch);
    src.save();
    if (g.kind === 'silhouette') {
      src.imageSmoothingEnabled = true;
      src.imageSmoothingQuality = 'high';
      src.drawImage(g.img, m, m, gw, gh);
      src.globalCompositeOperation = 'source-in';
      src.fillStyle = g.fill;
      src.fillRect(0, 0, cw, ch);
    } else {
      const grad = src.createLinearGradient(m, 0, m + gw, 0);
      for (const [at, color] of g.stops) grad.addColorStop(at, color);
      src.fillStyle = grad;
      src.fillRect(m, m, gw, gh);
    }
    src.restore();

    // 2. Each shadow cast from everything so far.
    g.shadows.forEach((sh, i) => {
      dst.clearRect(0, 0, cw, ch);
      dst.save();
      dst.shadowColor = sh.color;
      dst.shadowBlur = blurs[i] ?? 0;
      dst.drawImage(src.canvas, 0, 0, cw, ch, 0, 0, cw, ch);
      dst.restore();
      [src, dst] = [dst, src];
    });

    // 3. Into the scene, centred on the shape.
    ctx.save();
    ctx.globalAlpha *= Math.min(1, g.alpha);
    ctx.drawImage(src.canvas, 0, 0, cw, ch, g.x * w - gw / 2 - m, g.y * h - gh / 2 - m, cw, ch);
    ctx.restore();
  }

  render(now?: number): void {
    const tnow = now ?? performance.now();
    const t = (tnow - this._t0) / 1000;
    const ctx = this.ctx;
    const s = this.s;

    // --- advance the fade-to-black room transition ---
    const dt = Math.min(0.1, (tnow - (this._lastT || tnow)) / 1000);
    this._lastT = tnow;

    // --- ease the Fausto-curse "Vertigo" intensity toward its target (~0.7s each way) ---
    const curseTarget = Math.max(0, Math.min(1, s.curseVertigo));
    const curseRate = dt / 0.7;
    const curseDelta = curseTarget - this._curse;
    this._curse += Math.sign(curseDelta) * Math.min(curseRate, Math.abs(curseDelta));

    // --- ease the Desidia fast-forward intensity toward its target on the same ~0.7s cadence ---
    const ffwTarget = Math.max(0, Math.min(1, s.ffw));
    const ffwDelta = ffwTarget - this._ffw;
    this._ffw += Math.sign(ffwDelta) * Math.min(dt / 0.7, Math.abs(ffwDelta));

    const FADE_RATE = 1 / 0.4; // ~0.4s each way
    if (this._phase === 'out') {
      this._fade += dt * FADE_RATE;
      if (this._fade >= 1) {
        this._fade = 1;
        if (!this._pending?.loading) {
          if (this._pending) {
            this.scene = this._pending;
            this._pending = null;
          }
          this._phase = 'in';
        }
      }
    } else if (this._phase === 'in') {
      this._fade -= dt * FADE_RATE;
      if (this._fade <= 0) {
        this._fade = 0;
        this._phase = 'idle';
      }
    }

    if (!s.enabled) {
      // crisp full-res composite (only this un-degraded branch shows it)
      this._drawScene(this.cctx, VW, VH, this.scene, t, true);
      ctx.clearRect(0, 0, VW, VH);
      ctx.drawImage(this.crisp, 0, 0);
      this._postChrome(ctx, t, false);
      if (this._curse > 0.001) this._dizzy(ctx, t, this._curse);
      if (this._ffw > 0.001) this._ffwPass(ctx, t, this._ffw);
      this._drawFade(ctx);
      return;
    }

    // --- 1. PIXELATION: composite scene into the low-res buffer ---
    this._ensureLow();
    const lw = this.low.width;
    const lh = this.low.height;
    const lctx = this.lctx;
    lctx.imageSmoothingEnabled = true;
    // uniform: sprites share the bg's downsample. Off: bg degraded, sprites crisp
    // on top (the mismatched-fidelity failure mode).
    this._drawScene(lctx, lw, lh, this.scene, t, s.uniform);

    // --- 2–5. tone curve, posterise, palette grade, grain, flicker ---
    const img = lctx.getImageData(0, 0, lw, lh);
    this._processPixels(img, t);
    lctx.putImageData(img, 0, 0);

    // --- 6. upscale nearest-neighbour for crisp blocks ---
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VW, VH);
    ctx.drawImage(this.low, 0, 0, lw, lh, 0, 0, VW, VH);

    if (!s.uniform) {
      ctx.imageSmoothingEnabled = true;
      const tmp = document.createElement('canvas');
      tmp.width = VW;
      tmp.height = VH;
      const tctx = tmp.getContext('2d')!;
      const spriteOnly: EngineScene = { bg: null, sprites: this.scene.sprites };
      this._drawScene(tctx, VW, VH, spriteOnly, t, true);
      ctx.drawImage(tmp, 0, 0);
    }

    this._postChrome(ctx, t, true);
    if (this._curse > 0.001) this._dizzy(ctx, t, this._curse);
    if (this._ffw > 0.001) this._ffwPass(ctx, t, this._ffw);
    this._drawFade(ctx);
  }

  /**
   * The Desidia fast-forward layer (design handoff). An additive pass on top of the finished frame,
   * built exactly like `_dizzy`: one eased scalar `c` (0 = clean, 1 = full effect) times the
   * `ffwStrength` dial gives `k`, and the picture reads as a VHS tape being shuttled forward. Sub-
   * effects, in paint order: torn-line jitter (rows displaced sideways), pale tracking lines drifting
   * up the frame, a white-noise snow field, and tape-dropout speckle — all SLIGHT, sitting under the
   * existing degradation grain rather than replacing it. When Desidia is inactive (`c ≈ 0`) this never
   * runs, so the frame is the normal look. Pure canvas math over the existing plates; touches no game
   * state, RNG, or save (the `Math.random` here drives only pixels, exactly like the pass's grain).
   *
   * Accessibility: under `prefers-reduced-motion: reduce` (`s.reducedMotion`) every sub-effect is
   * skipped and the frame is left untouched — there is no static fallback; the room simply does not
   * fast-forward.
   */
  private _ffwPass(ctx: CanvasRenderingContext2D, t: number, c: number): void {
    const k = c * Math.max(0, Math.min(1, this.s.ffwStrength));
    if (k <= 0.001) return;
    const still = this.s.reducedMotion;
    // Snapshot the finished frame; every displacement below samples this stable copy so reads never
    // fight writes (mirrors how `_dizzy` uses `tmp`). Done before the reduced-motion gate so the
    // structure matches `_dizzy`; when `still` the sampled copy is simply never drawn back.
    const tmp = this.tmp2;
    const tctx = this.t2ctx;
    tctx.clearRect(0, 0, VW, VH);
    tctx.drawImage(this.canvas, 0, 0);

    if (!still) {
      // 1. Torn line jitter — a handful of rows displaced sideways each frame, as the head loses
      // tracking while the tape is shuttled forward.
      const tears = Math.round(2 + 7 * k);
      for (let i = 0; i < tears; i++) {
        const y = Math.random() * VH;
        const h = 2 + Math.random() * 6;
        const dx = (Math.random() - 0.5) * (12 + 64 * k);
        ctx.drawImage(tmp, 0, y, VW, h, dx, y, VW, h);
      }

      // 2. Tracking lines — two pale bands drifting up the frame, each nudged sideways, where the
      // head loses lock on the shuttled tape.
      const bands = 2;
      for (let i = 0; i < bands; i++) {
        const p = (t * 0.38 + i / bands) % 1.25;
        const by = (1.12 - p) * VH;
        const bh = 20 + 26 * i;
        if (by + bh < 0 || by > VH) continue;
        const shift = (8 + 34 * k) * (i % 2 === 0 ? 1 : -0.6);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, by, VW, bh);
        ctx.clip();
        ctx.globalAlpha = 0.9;
        ctx.drawImage(tmp, shift, -1);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.16 * k;
        ctx.fillStyle = '#cdc6b6';
        ctx.fillRect(0, by, VW, bh);
        ctx.restore();
        // The torn edge — a thin dark bar along the top of the band, unclipped.
        ctx.save();
        ctx.globalAlpha = 0.35 * k;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, by, VW, 2);
        ctx.restore();
      }

      // 3. White noise — a field of tape snow over the whole picture, regenerated each frame into the
      // low-res buffer and upscaled nearest-neighbour (the 5px snow blocks).
      const nd = this._noiseData;
      const px = nd.data;
      const density = 0.06 + 0.2 * k;
      for (let i = 0; i < px.length; i += 4) {
        if (Math.random() < density) {
          const v = 150 + Math.random() * 105;
          px[i] = v;
          px[i + 1] = v;
          px[i + 2] = v;
          px[i + 3] = 90 + Math.random() * 140;
        } else {
          px[i + 3] = 0;
        }
      }
      this.nctx.putImageData(nd, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.18 + 0.32 * k;
      ctx.drawImage(this.noise, 0, 0, VW, VH);
      ctx.restore();

      // 4. Dropout speckle — short bright flecks where the tape has lost signal.
      const flecks = Math.round(4 + 30 * k);
      ctx.save();
      for (let i = 0; i < flecks; i++) {
        const w = 4 + Math.random() * 26;
        const h = 1 + Math.random() * 2;
        ctx.fillStyle = `rgba(${206 + Math.random() * 49},${200 + Math.random() * 55},${182 + Math.random() * 60},${0.18 + Math.random() * 0.62 * k})`;
        ctx.fillRect(Math.random() * (VW - w), Math.random() * VH, w, h);
      }
      ctx.restore();
    }
  }

  /**
   * The Fausto-curse "Vertigo" layer (design handoff). An additive pass on top of the finished frame,
   * driven by one eased scalar `c` (0 = clean, 1 = full curse): the room sways and breathes, vision
   * doubles, a queasy chromatic split pulses, and the vignette closes to a tunnel — the malediction
   * given a body. When the curse is inactive (`c ≈ 0`) this never runs, so the frame is byte-for-byte
   * the normal look. Pure canvas math over the existing plates; touches no state, RNG, or save.
   *
   * Accessibility: under `prefers-reduced-motion: reduce` (`s.reducedMotion`) the vestibular
   * sub-effects (sway / zoom / double-vision / pulse) are skipped and only a steady tunnel vignette
   * remains, so the curse still registers without inducing motion sickness.
   */
  private _dizzy(ctx: CanvasRenderingContext2D, t: number, c: number): void {
    if (this.s.reducedMotion) {
      // Reduced motion: no positional motion — a steady tunnel vignette only (no breathing pulse).
      const inner = VH * (0.5 - 0.12 * c);
      const g = ctx.createRadialGradient(VW / 2, VH * 0.48, inner, VW / 2, VH / 2, VH * 0.92);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(2,1,1,${0.55 * c})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
      return;
    }

    const tmp = this.tmp;
    const tctx = this.tctx;
    tctx.clearRect(0, 0, VW, VH);
    tctx.drawImage(this.canvas, 0, 0); // snapshot the finished frame

    // --- 1. lens sway + tiny roll + breathing zoom ---
    const swayX = Math.sin(t * 0.8) * 34 * c;
    const swayY = Math.cos(t * 0.62) * 20 * c;
    const rot = Math.sin(t * 0.5) * 0.016 * c;
    const zoom = 1 + (Math.sin(t * 1.3) * 0.5 + 0.5) * 0.03 * c;

    ctx.clearRect(0, 0, VW, VH);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, VH); // black behind the swayed frame
    ctx.save();
    ctx.translate(VW / 2 + swayX, VH / 2 + swayY);
    ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    ctx.translate(-VW / 2, -VH / 2);
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();

    // --- 2. double-vision ghost, orbiting slowly (screen blend) ---
    const ox = Math.cos(t * 0.9) * 16 * c;
    const oy = Math.sin(t * 0.9) * 10 * c;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.013 + 0.3 * c;
    ctx.drawImage(tmp, ox, oy);
    ctx.drawImage(tmp, -ox, -oy);
    ctx.restore();

    // --- 3. queasy chromatic split, pulsing ---
    const ab = 2 + 7 * c * (0.6 + 0.4 * Math.sin(t * 2.1));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.12 * c;
    ctx.drawImage(tmp, -ab, 0);
    ctx.drawImage(tmp, ab, 0);
    ctx.restore();

    // --- 4. tunnel-vision vignette, breathing inward ---
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.3);
    const inner = VH * (0.5 - 0.18 * c * (0.55 + 0.45 * pulse));
    const g = ctx.createRadialGradient(VW / 2, VH * 0.48, inner, VW / 2, VH / 2, VH * 0.92);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(2,1,1,${0.55 * c})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  private _processPixels(img: ImageData, t: number): void {
    const s = this.s;
    const d = img.data;
    const w = img.width;
    const levels = Math.max(2, Math.round(s.levels));
    const step = 255 / (levels - 1);
    const grade = s.grade;
    const contrast = s.contrast;
    const black = s.black;
    const dither = s.dither;
    const flick = 1 + s.flicker * (0.6 * Math.sin(t * 9.3) + 0.4 * Math.sin(t * 3.1 + 1.7)) * 0.5;
    const grainAmt = s.grain * 255;
    const cr = 1 + black * 2.2;

    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const a = d[i + 3]!;
      if (a === 0) continue;
      let r = d[i]!;
      let g = d[i + 1]!;
      let b = d[i + 2]!;

      // tone curve: contrast about mid, then crush toward the black floor
      r = (r / 255 - 0.5) * contrast + 0.5;
      g = (g / 255 - 0.5) * contrast + 0.5;
      b = (b / 255 - 0.5) * contrast + 0.5;
      r = Math.pow(Math.max(0, r), cr) * flick * 255;
      g = Math.pow(Math.max(0, g), cr) * flick * 255;
      b = Math.pow(Math.max(0, b), cr) * flick * 255;

      // palette grade — blend toward the grimoire ramp by luminance
      if (grade > 0) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) | 0;
        const li = lum < 0 ? 0 : lum > 255 ? 255 : lum;
        r = r * (1 - grade) + PAL_LUT[li * 3]! * grade;
        g = g * (1 - grade) + PAL_LUT[li * 3 + 1]! * grade;
        b = b * (1 - grade) + PAL_LUT[li * 3 + 2]! * grade;
      }

      // ordered dither offset before quantisation
      if (dither) {
        const bx = (p % w) & 3;
        const by = ((p / w) | 0) & 3;
        const dd = BAYER[by * 4 + bx]! * step;
        r += dd;
        g += dd;
        b += dd;
      }

      if (grainAmt) {
        const n = (Math.random() - 0.5) * grainAmt;
        r += n;
        g += n;
        b += n;
      }

      // posterise (colour-depth crush)
      d[i] = Math.round(r / step) * step;
      d[i + 1] = Math.round(g / step) * step;
      d[i + 2] = Math.round(b / step) * step;
    }
  }

  // Scanlines, chromatic aberration, vignette — applied at display resolution.
  private _postChrome(ctx: CanvasRenderingContext2D, _t: number, doScan: boolean): void {
    const s = this.s;

    if (doScan && s.aberration > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.18;
      ctx.drawImage(this.canvas, -s.aberration, 0);
      ctx.drawImage(this.canvas, s.aberration, 0);
      ctx.restore();
    }

    if (doScan && s.scanlines > 0.01) {
      ctx.save();
      ctx.globalAlpha = s.scanlines;
      ctx.fillStyle = '#000';
      for (let y = 0; y < VH; y += 3) ctx.fillRect(0, y, VW, 1);
      ctx.restore();
    }

    if (s.vignette > 0.01) {
      const g = ctx.createRadialGradient(VW / 2, VH * 0.46, VH * 0.32, VW / 2, VH / 2, VH * 0.85);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${s.vignette})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
  }

  // The room-change curtain: pure black over everything (incl. grain + chrome).
  private _drawFade(ctx: CanvasRenderingContext2D): void {
    if (this._fade > 0.001) {
      ctx.fillStyle = `rgba(0,0,0,${this._fade})`;
      ctx.fillRect(0, 0, VW, VH);
    }
  }
}
