import { describe, expect, it } from 'vitest';
import { pickHandCard, type HandSlotBox } from '../../src/board/Hand';
import type { ObjectId } from '@openmtg/engine';

// Six overlapping 120px cards stepped by 60px (each card covers the right half of the one to its left).
const SLOTS: HandSlotBox[] = Array.from({ length: 6 }, (_, i) => ({
  id: `c${i}` as ObjectId,
  left: 100 + i * 60,
  right: 220 + i * 60,
  top: 700,
  bottom: 868,
}));

describe('non-blocking hand card hover (pickHandCard)', () => {
  it('switches immediately to the next overlapping card as soon as the pointer crosses its left edge', () => {
    // Pointer starts on card 0 (x=130, y=730), which is currently lifted (currentId = c0)
    expect(pickHandCard(SLOTS, 130, 730, 'c0' as ObjectId, { left: 100, right: 220, top: 600, bottom: 768 })).toBe('c0');
    // Pointer moves right to x=165 — still inside card 0's right half (100..220),
    // but already past card 1's left edge (160). Card 0 must NOT block card 1!
    expect(pickHandCard(SLOTS, 165, 730, 'c0' as ObjectId, { left: 100, right: 220, top: 600, bottom: 768 })).toBe('c1');
  });

  it('hits every card 0..5 in order during a smooth horizontal sweep without skipping any card', () => {
    const visited: string[] = [];
    let cur: ObjectId | null = null;
    for (let x = 110; x <= 510; x += 20) {
      const lifted = cur ? { left: SLOTS[Number(cur.slice(1))]!.left, right: SLOTS[Number(cur.slice(1))]!.right, top: 600, bottom: 768 } : null;
      const next = pickHandCard(SLOTS, x, 740, cur, lifted);
      if (next && visited[visited.length - 1] !== next) visited.push(next);
      cur = next;
    }
    expect(visited).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5']);
  });

  it('keeps the currently lifted card hovered when moving up onto its raised upper half', () => {
    const liftedC0 = { left: 100, right: 220, top: 600, bottom: 768 };
    // Pointer moves up above the resting hand top (700) into c0's raised area (y=640, x=190)
    expect(pickHandCard(SLOTS, 190, 640, 'c0' as ObjectId, liftedC0)).toBe('c0');
    // Moving completely outside the raised card clears hover
    expect(pickHandCard(SLOTS, 250, 640, 'c0' as ObjectId, liftedC0)).toBeNull();
  });
});
