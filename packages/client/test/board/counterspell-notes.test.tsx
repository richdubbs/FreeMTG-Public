/**
 * What a player deciding whether to counter reads: a spell that can't be countered says so on the stack, with the reason (another object's static ability,
 * CR 101.2, 701.6a), and a spell with split second on the stack says why nothing can be cast or activated (CR 702.61a).
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { splitSecondText } from '../../src/prompts/PriorityPrompt';
import { act, find, renderPrompt, scenario } from '../prompts/harness';
import { inStack } from './stack-zoom';

const split = compileCard({
  name: 'Test Split Second', oracle_id: '00000000-0000-4000-8000-000000003501', layout: 'normal', type_line: 'Instant', mana_cost: '{G}',
  oracle_text: 'Split second\nYou gain 3 life.', keywords: ['Split second'],
} as OracleCard);

/** Alice casts `spell` (paid for by her Forests); Bob, holding Counterspell and two Islands, has priority. */
function castThenBob(spell: string, aliceBattlefield: string[] = []): GameState {
  let s = scenario(['Forest', 'Island', 'Grizzly Bears', 'Counterspell', 'Allosaurus Shepherd'], {
    defs: [split], p1: { hand: [spell], battlefield: ['Forest', 'Forest', ...aliceBattlefield] }, p2: { hand: ['Counterspell'], battlefield: ['Island', 'Island'] },
  });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  while (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
  while (s.pending?.kind === 'priority' && s.pending.player === 'p1') s = act(s, { type: 'pass', player: 'p1' });
  expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
  return s;
}

describe('counterspell decisions', () => {
  it('a green spell under Allosaurus Shepherd says on the stack that it can\'t be countered, and why', () => {
    const view = viewFor(castThenBob('Grizzly Bears', ['Allosaurus Shepherd']), 'p2');
    expect(stackItems(view)[0]!.cantBeCountered).toMatch(/Green spells you control can't be countered.*Allosaurus Shepherd/);
    render(<GameBoard view={view} />);
    expect(inStack('.stack-cant-counter')[0]?.textContent).toMatch(/^Can't be countered: .*Allosaurus Shepherd/);
  });

  it('negative: the same spell without Allosaurus Shepherd shows no such line', () => {
    const view = viewFor(castThenBob('Grizzly Bears'), 'p2');
    expect(stackItems(view)[0]!.cantBeCountered).toBeUndefined();
    render(<GameBoard view={view} />);
    expect(inStack('.stack-cant-counter')).toEqual([]);
  });

  it('split second: the priority prompt says why Counterspell is not offered', () => {
    const s = castThenBob('Test Split Second');
    expect(splitSecondText(viewFor(s, 'p2'))).toMatch(/^Test Split Second has split second: nobody can cast spells/);
    renderPrompt(s);
    expect(document.querySelector('.prompt-split-second')?.textContent).toMatch(/Test Split Second has split second/);
  });

  it('negative: an ordinary spell on the stack gives no split second line', () => {
    const s = castThenBob('Grizzly Bears');
    expect(splitSecondText(viewFor(s, 'p2'))).toBeNull();
    renderPrompt(s);
    expect(document.querySelector('.prompt-split-second')).toBeNull();
  });
});
