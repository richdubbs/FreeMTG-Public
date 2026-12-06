/**
 * CR 719.3b: a card cast for its prototype cost is a smaller creature; the cast line in the log says so, so every player knows which version is coming
 * (a full cast says nothing extra).
 */
import { describe, expect, it } from 'vitest';
import { act, answer, legal, scenario } from '../m3/scenario';
import type { GameState } from '../../src/index';

const CARD = 'Phyrexian Fleshgorger';

function castBy(s: GameState, label: RegExp): string[] {
  const a = legal(s, 'p1').find((x) => label.test(x.label));
  expect(a).toBeDefined();
  const start = s.log.length;
  let t = act(s, a!.action);
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
  return t.log.slice(start).map((e) => e.text);
}

describe('prototype cast log', () => {
  it('CR 719.3b: "Alice casts Phyrexian Fleshgorger as a prototype."', () => {
    const s = scenario([CARD, 'Swamp'], { p1: { hand: [CARD], battlefield: Array(8).fill('Swamp') } });
    expect(castBy(s, /\(prototype\)$/)).toContain('Alice casts Phyrexian Fleshgorger as a prototype.');
  });
  it('a full-cost cast says nothing about a prototype', () => {
    const s = scenario([CARD, 'Swamp'], { p1: { hand: [CARD], battlefield: Array(8).fill('Swamp') } });
    expect(castBy(s, /^Cast Phyrexian Fleshgorger$/)).toContain('Alice casts Phyrexian Fleshgorger.');
  });
});
