/**
 * A triggered ability that triggers an additional time (CR 603.2d: Panharmonicon) puts two identical entries on the stack: the second one says which
 * permanent made it trigger again, for both players, and the first one says nothing.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { castAuto, pass, scenario } from '../prompts/harness';
import { inStack } from './stack-zoom';

function mulldrifter(doubler: boolean): GameState {
  const islands = Array(5).fill('Island') as string[];
  const s = scenario(['Panharmonicon', 'Mulldrifter', 'Island'], { p1: { hand: ['Mulldrifter'], battlefield: doubler ? ['Panharmonicon', ...islands] : islands } });
  return pass(pass(castAuto(s, 'Mulldrifter')));
}

describe('a trigger that triggered an additional time, on the stack', () => {
  it('Panharmonicon: one of the two Mulldrifter triggers says it triggered again because of Panharmonicon, for both players', () => {
    const s = mulldrifter(true);
    for (const p of ['p1', 'p2'] as const) {
      const items = stackItems(viewFor(s, p));
      expect(items.map((i) => i.name)).toEqual(['Mulldrifter', 'Mulldrifter']);
      expect(items.map((i) => i.extraTrigger).filter((x) => x !== undefined)).toEqual(['Triggered an additional time because of Panharmonicon']);
    }
    render(<GameBoard view={viewFor(s, 'p2')} cardsMayOverlap />);
    expect(inStack('.stack-extra-trigger').map((e) => e.textContent)).toEqual(['Triggered an additional time because of Panharmonicon']);
    expect(s.log.some((l) => l.text === "Mulldrifter's ability triggers an additional time because of Panharmonicon.")).toBe(true);
  });
  it('negative: without Panharmonicon the single trigger carries no such line', () => {
    const items = stackItems(viewFor(mulldrifter(false), 'p1'));
    expect(items).toHaveLength(1);
    expect(items[0]!.extraTrigger).toBeUndefined();
  });
});
