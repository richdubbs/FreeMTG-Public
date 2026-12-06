/**
 * Copies of a spell on the stack (CR 707.10): Grapeshot's storm copies are each marked "Copy" on their name line (kept on the compact list beside the pile,
 * where the kind line is hidden) and on the pile on the table, each with its own targets; the real Grapeshot carries no such mark.
 */
import { render } from '@testing-library/react';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard, stackItems } from '../../src/board';
import { act, answer, find, pass, scenario } from '../prompts/harness';
import { stackDetails } from './stack-zoom';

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

/** Two spells, then Grapeshot; its storm trigger resolves (the copies keep their target) and the two copies wait on the stack above Grapeshot. */
function copiesOnStack(): GameState {
  let s: GameState = scenario([], { p1: { hand: ['Test Gain', 'Test Gain', 'Grapeshot'] }, defs: [GRAPESHOT, GAIN] } as never);
  for (let i = 0; i < 2; i++) s = pass(pass(cast(s, 'Test Gain')));
  s = pass(pass(cast(s, 'Grapeshot')));
  while (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false } as never);
  return s;
}

describe('copies of a spell on the stack are marked as copies', () => {
  it('CR 707.10: each storm copy says "Copy" on its line and on the pile; the real Grapeshot does not', () => {
    const v = viewFor(copiesOnStack(), 'p2');
    const items = stackItems(v);
    expect(items.map((i) => [i.name, i.isCopy])).toEqual([['Grapeshot', true], ['Grapeshot', true], ['Grapeshot', false]]);
    for (const overlap of [true, false]) {
      const { container, unmount } = render(<GameBoard view={v} cardsMayOverlap={overlap} />);
      // the zoom of each card on the pile (only the top one stands there while pictures may not overlap)
      const rows = stackDetails(container);
      expect(rows.map((r) => r.querySelector('.stack-head .badge-copy')?.textContent ?? null)).toEqual(overlap ? ['Copy', 'Copy', null] : ['Copy']);
      // each copy shows its own target
      expect(rows.map((r) => r.querySelector('.stack-targets')?.textContent)).toEqual(overlap ? ['Targets: Bob', 'Targets: Bob', 'Targets: Bob'] : ['Targets: Bob']);
      const pile = [...container.querySelectorAll('.table-stack-item')];
      expect(pile.map((p) => p.querySelector('.table-stack-copy') !== null).sort()).toEqual(overlap ? [false, true, true] : [true]);
      unmount();
    }
  });
});
