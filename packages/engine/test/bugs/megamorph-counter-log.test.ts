/**
 * Megamorph (CR 702.37b): "Turn it face up any time for its megamorph cost and put a +1/+1 counter on it." The counter is put on as the permanent turns face
 * up, and the log says so (before, the counter appeared on the card with no log line). Turning a morph face up puts no counter and says nothing of one.
 */
import { describe, expect, it } from 'vitest';
import { lands, putFaceDown, scenario, turnUp, viewFor } from '../m6/face-down/support';

describe('megamorph: the +1/+1 counter is in the log', () => {
  it('CR 702.37b: Den Protector turned face up for its megamorph cost: both players read the counter line', () => {
    let s = scenario(['Den Protector', 'Forest'], { p1: { battlefield: lands('Forest', 2) } });
    let id: string;
    [s, id] = putFaceDown(s, 'p1', 'Den Protector', { by: 'megamorph', profile: 'plain' });
    s = turnUp(s, id);
    expect(s.objects[id]!.counters['+1/+1']).toBe(1);
    for (const p of ['p1', 'p2'] as const) {
      const lines = viewFor(s, p).log.map((l) => l.text);
      expect(lines).toContain('A +1/+1 counter is put on Den Protector (megamorph).');
    }
  });

  it('CR 702.37e: a morph turned face up gets no counter and no counter line', () => {
    let s = scenario(['Branchsnap Lorian', 'Forest'], { p1: { battlefield: lands('Forest', 2) } });
    let id: string;
    [s, id] = putFaceDown(s, 'p1', 'Branchsnap Lorian', { by: 'morph', profile: 'plain' });
    s = turnUp(s, id);
    expect(s.objects[id]!.faceDown).toBeFalsy();
    expect(s.objects[id]!.counters['+1/+1'] ?? 0).toBe(0);
    expect(s.log.some((l) => /counter is put on Branchsnap Lorian/.test(l.text))).toBe(false);
  });
});
