import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, find, lifeOf, pass, runCombat, scenario } from '../m5/helpers';

// Combat lifelink is an ordinary life-gain event: "would gain life" replacements apply (CR 120.3f, 614.1a, 702.15b).
function settle(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 40 && t.pending && t.pending.kind !== 'priority'; i++) {
    const d = t.pending;
    if (d.kind === 'chooseReplacement') t = answer(t, { kind: 'chooseReplacement', id: d.options[0]!.id });
    else break;
  }
  return t;
}

describe('A-13: combat lifelink under life-gain replacements', () => {
  for (const [card, who, expected] of [['Tainted Remedy', 'p2', 17], ['Sulfuric Vortex', 'p2', 20], ['Pest Rescuer', 'p1', 24]] as const) {
    it(`${card}`, () => {
      const s0 = scenario(['Aardvark Sloth', card], { p1: { battlefield: ['Aardvark Sloth', ...(who === 'p1' ? [card] : [])] }, p2: { battlefield: who === 'p2' ? [card] : [] } });
      const s = settle(runCombat(s0, { attack: [[find(s0, 'Aardvark Sloth', 'battlefield')]] }));
      expect(lifeOf(s, 'p1')).toBe(expected);
    });
  }
  it('plain lifelink still gains 3', () => {
    const s0 = scenario(['Aardvark Sloth'], { p1: { battlefield: ['Aardvark Sloth'] } });
    expect(lifeOf(runCombat(s0, { attack: [[find(s0, 'Aardvark Sloth', 'battlefield')]] }), 'p1')).toBe(23);
  });
});
