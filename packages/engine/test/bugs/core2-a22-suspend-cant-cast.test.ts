/**
 * Suspend is a special action the player takes only "if you could begin to cast this card by putting it onto the stack from your hand" (CR 702.62a, 116.2f,
 * 601.3; cited from memory): an effect that stops them casting it stops the suspend too.
 */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array<string>(n).fill(name);
const suspends = (s: ReturnType<typeof scenario>): string[] => legalActions(s, 'p1').filter((a) => /^Suspend/.test(a.label)).map((a) => a.label);

describe('suspend and "can\'t cast"', () => {
  it('Void Winnower (spells with an even mana value): Greater Gargadon (10) and Sol Talisman (0) are not offered', () => {
    const s = scenario(['Greater Gargadon', 'Sol Talisman', 'Mountain', 'Void Winnower'], {
      p1: { hand: ['Greater Gargadon', 'Sol Talisman'], battlefield: L(2, 'Mountain') }, p2: { battlefield: ['Void Winnower'] } });
    expect(suspends(s)).toEqual([]);
  });

  it('negative: without Void Winnower both are offered', () => {
    const s = scenario(['Greater Gargadon', 'Sol Talisman', 'Mountain'], { p1: { hand: ['Greater Gargadon', 'Sol Talisman'], battlefield: L(2, 'Mountain') } });
    expect(suspends(s)).toHaveLength(2);
  });
});
