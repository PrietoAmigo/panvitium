/* roomArt.ts: everything the rooms can draw on their canvas, loaded and decoded at launch.

   Walking through a door, a ringing phone, a new acolyte or a fresh invocation all swap art into the
   room's degradation pass. Loaded on demand, each first swap would wait on the network behind a
   black curtain and then drop frames decoding on the main thread; pinned here it is simply there.

   Only the rooms' art: the menus, the cinematics and the subliminal plates load as they are needed
   (all of it together is over 100 MB, and several hundred once decoded). */

import { CALL_PLATE_ANSWERING, CALL_PLATE_RING } from './calls-in.data.js';
import { BOUND_INVOCATION_VISUALS, ROOM_PLATES, altarPlateForAcolytes } from './degrade.data.js';
import { pinImage } from './DegradedScene.js';

/** Every image a room can draw, most wanted first: the Altar Room (the game opens there), the rooms
 *  through its doors, the Studio's phone plates, then the bound figures. */
export function roomArtUrls(): string[] {
  return [
    ...[0, 1, 2, 3, 4].map(altarPlateForAcolytes),
    ROOM_PLATES.invocation,
    ROOM_PLATES.studio,
    CALL_PLATE_RING,
    CALL_PLATE_ANSWERING,
    ...Object.values(BOUND_INVOCATION_VISUALS).map((v) => v.src),
  ];
}

/** Start loading all of it. Art that fails is left to load again when a room asks for it. */
export function preloadRoomArt(): void {
  for (const url of roomArtUrls()) pinImage(url).catch(() => undefined);
}
