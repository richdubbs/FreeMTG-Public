/**
 * CR 508.1c, 508.8: when a restriction keeps every creature of the active player from attacking, there is no declaration, and the log says why (Ensnaring
 * Bridge), so the skipped attack has a reason on screen. A creature that is only tapped or lacks haste gives no such line.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { advanceTo, scenario } from '../m5/helpers';

const reasons = (s: GameState): string[] => s.log.map((l) => l.text).filter((t) => /can attack this combat/.test(t));

describe('a restriction that stops every attack is named in the log (CR 508.1c)', () => {
  it('Ensnaring Bridge with an empty hand: Grizzly Bears cannot attack, and the log says why', () => {
    let s: GameState = scenario(['Ensnaring Bridge', 'Grizzly Bears'], { p1: { battlefield: ['Ensnaring Bridge', 'Grizzly Bears'], hand: [] } });
    s = advanceTo(s, s.turn.number, 'main2');
    expect(s.pending?.kind).not.toBe('declareAttackers');
    const r = reasons(s);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatch(/^None of .+'s creatures can attack this combat\. Grizzly Bears[: ]/);
    expect(s.log.find((l) => /can attack this combat/.test(l.text))!.rules).toContain('CR 508.1c');
  });

  it('no restriction (the only creature is tapped): no line', () => {
    let s: GameState = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    const bears = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears')!;
    s = { ...s, objects: { ...s.objects, [bears]: { ...s.objects[bears]!, tapped: true } } };
    s = advanceTo(s, s.turn.number, 'main2');
    expect(reasons(s)).toEqual([]);
  });

  it('a creature with defender is not news: no line (CR 702.3b)', () => {
    let s: GameState = scenario(['Wall of Stone'], { p1: { battlefield: ['Wall of Stone'] } });
    s = advanceTo(s, s.turn.number, 'main2');
    expect(reasons(s)).toEqual([]);
  });
});
