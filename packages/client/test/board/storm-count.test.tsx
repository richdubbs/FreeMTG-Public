/**
 * The storm count on the stack (CR 702.40a): Grapeshot's storm trigger waiting on the stack says how many spells were cast before it this turn, so how many copies
 * it makes, to both players (the count is public); each player's panel counts the spells they cast this turn.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard, stackItems } from '../../src/board';
import { act, answer, find, pass, scenario } from '../prompts/harness';
import { pointAtStack } from './stack-zoom';

function card(name: string, type: string, text: string): ReturnType<typeof compileCard> {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
}
const GRAPESHOT = card('Grapeshot', 'Sorcery', 'Grapeshot deals 1 damage to any target.\nStorm');
const GAIN = card('Test Gain', 'Instant', 'You gain 1 life.');

function cast(s: GameState, name: string): GameState {
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
  return t;
}

/** Alice casts `before` spells that resolve, then Grapeshot: its storm trigger is on top of the stack. */
function stormOnStack(before: number): GameState {
  let s: GameState = scenario([], { p1: { hand: [...Array(before).fill('Test Gain'), 'Grapeshot'] }, defs: [GRAPESHOT, GAIN] } as never);
  for (let i = 0; i < before; i++) s = pass(pass(cast(s, 'Test Gain')));
  return cast(s, 'Grapeshot');
}

describe('the storm count on the stack', () => {
  it('CR 702.40a: two spells before Grapeshot: the trigger shows storm count 2 to both players', () => {
    const s = stormOnStack(2);
    for (const p of ['p1', 'p2'] as const) {
      const top = stackItems(viewFor(s, p))[0]!;
      expect(top.kind).toBe('triggered');
      expect(top.stormCount).toBe(2);
    }
    render(<GameBoard view={viewFor(s, 'p2')} />);
    pointAtStack();
    expect(screen.getAllByText('Storm count: 2 (2 copies)').length).toBeGreaterThan(0);
    // Alice's panel counts her three spells this turn (the two before and Grapeshot); Bob cast none and shows no count
    expect(screen.getByLabelText('Spells cast this turn: 3').textContent).toBe('3 spells this turn');
    expect(screen.getAllByLabelText(/^Spells cast this turn/)).toHaveLength(1);
  });
  it('no spell before: storm count 0; the spell itself shows no count', () => {
    const items = stackItems(viewFor(stormOnStack(0), 'p1'));
    expect(items[0]!.stormCount).toBe(0);
    expect(items[1]!.kind).toBe('spell');
    expect(items[1]!.stormCount).toBeUndefined();
  });
});
