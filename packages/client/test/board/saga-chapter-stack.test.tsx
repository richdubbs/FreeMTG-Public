/**
 * A Saga's chapter ability on the stack (CR 715.2c, 715.4, 704.5s): the entry says which chapter triggered, which an "I, II --" ability's own text does not,
 * and the final chapter says the Saga is sacrificed after it resolves.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { advanceTo, castAuto, pass, scenario } from '../prompts/harness';
import { inStack } from './stack-zoom';

function benalia(turn: 1 | 3 | 5): GameState {
  let s = scenario(['History of Benalia', 'Plains'], { p1: { hand: ['History of Benalia'], battlefield: ['Plains', 'Plains', 'Plains'] } });
  s = pass(pass(castAuto(s, 'History of Benalia')));
  if (turn >= 3) s = advanceTo(pass(pass(s)), 3, 'main1');
  if (turn >= 5) s = advanceTo(pass(pass(s)), 5, 'main1');
  return s;
}

describe("a Saga's chapter ability on the stack", () => {
  it('chapter II of an "I, II" ability is named on the stack entry, for both players', () => {
    const s = benalia(3);
    for (const p of ['p1', 'p2'] as const) {
      const view = viewFor(s, p);
      expect(stackItems(view)[0]!.chapter).toBe('Chapter II');
    }
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(inStack('.stack-chapter')[0]?.textContent).toBe('Chapter II');
  });
  it('the final chapter says the Saga is sacrificed after it resolves', () => {
    const view = viewFor(benalia(5), 'p1');
    expect(stackItems(view)[0]!.chapter).toBe('Chapter III (final chapter): the Saga is sacrificed after this resolves');
  });
});
