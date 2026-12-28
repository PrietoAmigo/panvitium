import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_DEGRADE, DegradePass, applySpriteTint, spriteArtSize } from './degrade.js';

// The Fausto-curse "Vertigo" layer is an additive pass gated on `curseVertigo`. The no-curse
// invariant: the shipped recipe leaves the layer off, so a frame with no curse is byte-for-byte the
// normal game look. (The canvas render itself needs a real 2D context, unavailable under jsdom, so
// the invariant is asserted at the recipe level — the default the integrator spreads over.)
describe('DEFAULT_DEGRADE — Fausto-curse Vertigo defaults', () => {
  it('ships with the curse layer off (curseVertigo 0)', () => {
    expect(DEFAULT_DEGRADE.curseVertigo).toBe(0);
  });

  it('does not assume reduced motion', () => {
    expect(DEFAULT_DEGRADE.reducedMotion).toBe(false);
  });
});

// The Desidia fast-forward layer is an additive pass gated on `ffw`, exactly like the curse. Same
// no-effect invariant: shipped off (`ffw` 0), so a frame with Desidia inactive is the normal look;
// and the author-side strength dial ships at its tuned 0.35. Asserted at the recipe level (no canvas
// context under jsdom), matching the Vertigo defaults test above.
describe('DEFAULT_DEGRADE — Desidia fast-forward defaults', () => {
  it('ships with the fast-forward layer off (ffw 0)', () => {
    expect(DEFAULT_DEGRADE.ffw).toBe(0);
  });

  it('keeps the tuned fast-forward strength dial (ffwStrength 0.35)', () => {
    expect(DEFAULT_DEGRADE.ffwStrength).toBe(0.35);
  });
});

// A bound figure's colour filter (the Invocation Room's amber) runs once over the art's pixels.
// The canvas readback needs a real 2D context, so the filter itself is asserted on raw RGBA.
describe('applySpriteTint', () => {
  const AMBER = { rgb: [0xec, 0x8a, 0x00] as const, density: 0.4 };
  const lum = (d: Uint8ClampedArray, i: number): number =>
    0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;

  it('warms a neutral grey toward amber (red > green > blue) at the same luminance', () => {
    const d = new Uint8ClampedArray([128, 128, 128, 255]);
    applySpriteTint(d, AMBER);
    expect(d[0]!).toBeGreaterThan(d[1]!);
    expect(d[1]!).toBeGreaterThan(d[2]!);
    expect(Math.abs(lum(d, 0) - 128)).toBeLessThanOrEqual(1);
    expect(d[3]).toBe(255);
  });

  it('leaves alpha, black and fully transparent pixels alone', () => {
    const d = new Uint8ClampedArray([0, 0, 0, 200, 90, 160, 220, 0]);
    applySpriteTint(d, AMBER);
    expect([...d]).toEqual([0, 0, 0, 200, 90, 160, 220, 0]);
  });

  it('is a no-op at zero density', () => {
    const d = new Uint8ClampedArray([40, 180, 60, 255]);
    applySpriteTint(d, { rgb: AMBER.rgb, density: 0 });
    expect([...d]).toEqual([40, 180, 60, 255]);
  });

  it('keeps the tint slight: a green figure stays green, only shifted warm', () => {
    const d = new Uint8ClampedArray([40, 180, 60, 255]);
    applySpriteTint(d, AMBER);
    expect(d[1]!).toBeGreaterThan(d[0]!);
    expect(d[1]!).toBeGreaterThan(d[2]!);
    expect(d[2]!).toBeLessThan(60);
  });
});

// A sprite's art is a decoded image or a canvas painted ahead of time (the first-descent dissolve
// frames); the engine sizes either one, and skips art with nothing to draw yet.
describe('spriteArtSize', () => {
  it('sizes a canvas by its bitmap, and skips an empty one', () => {
    const c = document.createElement('canvas');
    c.width = 854;
    c.height = 480;
    expect(spriteArtSize(c)).toEqual({ w: 854, h: 480 });
    c.width = 0;
    expect(spriteArtSize(c)).toBeNull();
  });

  it('sizes a decoded bitmap by its pixels, and skips one already closed', () => {
    expect(spriteArtSize({ width: 1680, height: 936 } as ImageBitmap)).toEqual({ w: 1680, h: 936 });
    expect(spriteArtSize({ width: 0, height: 0 } as ImageBitmap)).toBeNull();
  });

  it('sizes a decoded image by its natural size, and skips one still loading', () => {
    const im = new Image();
    expect(spriteArtSize(im)).toBeNull();
    Object.defineProperty(im, 'complete', { value: true });
    Object.defineProperty(im, 'naturalWidth', { value: 1672 });
    Object.defineProperty(im, 'naturalHeight', { value: 941 });
    expect(spriteArtSize(im)).toEqual({ w: 1672, h: 941 });
  });
});

// The room-change curtain: closes on the old room, opens on the new one, and never opens on a room
// whose art is still loading. jsdom has no 2D canvas, so the context is a stub that records the art
// drawn into the scene.
describe('the room-change curtain', () => {
  const plate = (): ImageBitmap => ({ width: 1680, height: 936 }) as ImageBitmap;
  let drawn: unknown[] = [];

  function makePass(): DegradePass {
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get: (target, prop) => {
        if (prop === 'drawImage') return (art: unknown) => void drawn.push(art);
        if (prop === 'getImageData' || prop === 'createImageData')
          return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
        if (prop in target) return target[prop];
        return () => ({ addColorStop: () => undefined });
      },
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    return new DegradePass(document.createElement('canvas'));
  }

  /** Run the pass for `seconds` and say which art its last frame drew. */
  let now = 0;
  function run(pass: DegradePass, seconds: number): unknown[] {
    for (let t = 0; t < seconds; t += 0.05) {
      now += 50;
      drawn = [];
      pass.render(now);
    }
    return drawn;
  }

  beforeEach(() => {
    now = performance.now();
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('swaps to the new room at full black', () => {
    const pass = makePass();
    const [altar, studio] = [plate(), plate()];
    pass.setScene({ bg: altar, sprites: [] }, false);
    pass.setScene({ bg: studio, sprites: [] }, true);
    expect(run(pass, 0.2)).toContain(altar);
    expect(run(pass, 0.4)).toContain(studio);
  });

  it('stays closed while the new room is loading, and opens once it has loaded', () => {
    const pass = makePass();
    const [altar, studio] = [plate(), plate()];
    pass.setScene({ bg: altar, sprites: [] }, false);
    pass.setScene({ bg: null, sprites: [], loading: true }, true);
    expect(run(pass, 3)).toContain(altar); // under full black: nothing has been revealed
    pass.setScene({ bg: studio, sprites: [], loading: false }, false);
    expect(run(pass, 0.1)).toContain(studio);
  });
});
