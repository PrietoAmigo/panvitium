/** The launch preload covers everything the rooms can draw, and only art that ships. */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { BOUND_INVOCATION_VISUALS, ROOM_PLATES, altarPlateForAcolytes } from './degrade.data.js';
import { roomArtUrls } from './roomArt.js';

describe('roomArtUrls', () => {
  it('lists every plate and every bound figure', () => {
    const urls = roomArtUrls();
    for (const n of [0, 1, 2, 3, 4]) expect(urls).toContain(altarPlateForAcolytes(n));
    expect(urls).toContain(ROOM_PLATES.invocation);
    expect(urls).toContain(ROOM_PLATES.studio);
    for (const v of Object.values(BOUND_INVOCATION_VISUALS)) expect(urls).toContain(v.src);
  });

  it('lists each file once, and only files that exist', () => {
    const urls = roomArtUrls();
    expect(new Set(urls).size).toBe(urls.length);
    const missing = urls.filter((u) => !existsSync(resolve(process.cwd(), `public${u}`)));
    expect(missing).toEqual([]);
  });
});
