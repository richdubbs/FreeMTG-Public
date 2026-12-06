/**
 * The stack entry of a modal triggered ability says which mode was chosen (CR 700.2a, 603.3c), and a copy's P/T on the card is not compared with the
 * printed card's (CR 707.2, 707.9b: a token copy made "except it's 1/1" has 1/1 as its base).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type CardDef, type Chars, type GameObject, type GameState } from '@openmtg/engine';
import { stackItems } from '../../src/board/model';
import { overlayOf } from '../../src/board/CardOverlay';
import { advanceTo, answer, scenario } from '../prompts/harness';
import { card } from '../../../engine/test/cloud/r3-cost/support';

const CHARM = card('Test Charm Engine', 'Enchantment', 'At the beginning of your upkeep, choose one —\n• You gain 1 life.\n• Draw a card.');

function triggered(pick: string): GameState {
  let s = advanceTo(scenario([], { p1: { battlefield: ['Test Charm Engine'] }, p2: {}, defs: [CHARM] }), 3, 'upkeep');
  for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [pick] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(p.kind);
  }
  return s;
}

describe('a modal trigger and a copy on the board', () => {
  it('a modal trigger on the stack shows its chosen mode to both players', () => {
    for (const [pick, text] of [['0', 'You gain 1 life.'], ['1', 'Draw a card.']] as const) {
      const s = triggered(pick);
      for (const p of ['p1', 'p2'] as const) expect(stackItems(viewFor(s, p)).map((i) => i.chosenModes), `${pick} ${p}`).toEqual([[text]]);
    }
  });
  it('a token copy made 1/1 (offspring) or a permanent copying another is not said to be "printed" as the card it copies', () => {
    const mouse = { id: 'Manifold Mouse', name: 'Manifold Mouse', layout: 'normal', faces: [{ name: 'Manifold Mouse', typeLine: 'Creature — Mouse Soldier', power: '1', toughness: '2', abilities: [] }] } as unknown as CardDef;
    const chars = { name: 'Manifold Mouse', power: '2', toughness: '2', types: ['Creature'] } as unknown as Chars;
    const o = (kind: string): GameObject => ({ id: 'o1', kind, counters: { '+1/+1': 1 }, faceDown: false }) as unknown as GameObject;
    expect(overlayOf(o('card'), mouse, 0, chars, true).pt?.title).toMatch(/printed 1\/2/);
    expect(overlayOf(o('card'), mouse, 0, chars, true, true).pt?.title).not.toMatch(/printed/);
    expect(overlayOf(o('token'), mouse, 0, chars, true).pt?.title).not.toMatch(/printed/);
  });
});
