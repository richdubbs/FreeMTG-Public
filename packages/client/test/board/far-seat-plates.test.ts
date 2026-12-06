/**
 * The shared table seen from the viewer's own seat (SharedTable `ownSeatBase`, the resting framing while the camera follows the mouse): the far seats'
 * name plates sit along the table's top edge and the near seats' along its bottom edge. Both must stay inside the table area (it clips), at laptop,
 * desktop and small sizes, for 3-4 players (seats one column wide) and 2 players (one seat across the whole table). Otherwise the far players cannot be
 * told apart: their discs shorten "Computer 3" and "Computer 4" to the same "Comput...".
 */
import { describe, expect, it } from 'vitest';
import { REST_POSE, projectPoint, tableGeometry, type CameraPose } from '../../src/board/table/camera';
import { ownSeatBase } from '../../src/board/table/SharedTable';

/** The far row starts about 10 px below the plane's top edge and its plate is about 18 px tall; the near plate ends about 14 px above the bottom edge. */
const FAR_PLATE_TOP = 10;
const NEAR_PLATE_BOTTOM = 14;

const SIZES: [number, number][] = [
  [1025, 565], // 1366 x 768 window: the table area beside the side rail
  [1579, 877], // 1920 x 1080
  [960, 560],
  [700, 420],
];

describe("the own-seat framing keeps every seat's name plate on screen", () => {
  for (const [span, col] of [[1, 0], [1, 1], [2, 0]] as const) {
    it(`seats ${span === 1 ? `one column wide (column ${col})` : 'across the table'}`, () => {
      const pose: CameraPose = { ...REST_POSE, ...ownSeatBase(span, col) };
      for (const [w, h] of SIZES) {
        const g = tableGeometry(w, h);
        const farTop = projectPoint(pose, g, 0, -g.planeH / 2 + FAR_PLATE_TOP).y;
        const nearBottom = projectPoint(pose, g, 0, g.planeH / 2 - NEAR_PLATE_BOTTOM).y;
        expect(farTop, `far plate at ${w}x${h}`).toBeGreaterThanOrEqual(-h / 2);
        expect(nearBottom, `near plate at ${w}x${h}`).toBeLessThanOrEqual(h / 2);
      }
    });
  }
});
