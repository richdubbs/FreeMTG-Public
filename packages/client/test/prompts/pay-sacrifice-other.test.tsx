/**
 * The payment prompt names what Auto pay sacrifices for mana when a mana ability sacrifices another permanent as its cost (Gilded Goose: "{T}, Sacrifice a
 * Food: Add one mana of any color.", CR 605.3a, 118.3), not only when the source sacrifices itself (a Treasure).
 */
import { compileCard, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { act, castAuto, find, passBoth, renderPrompt, scenario } from './harness';

const goose = compileCard({ name: 'Gilded Goose', layout: 'normal', mana_cost: '{G}', type_line: 'Creature — Bird', power: '0', toughness: '2', oracle_text: 'Flying\nWhen this creature enters, create a Food token. (It\'s an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")\n{1}{G}, {T}: Create a Food token.\n{T}, Sacrifice a Food: Add one mana of any color.' } as never);
const finks = compileCard({ name: 'Kitchen Finks', layout: 'normal', mana_cost: '{1}{G/W}{G/W}', type_line: 'Creature — Ouphe', power: '3', toughness: '2', oracle_text: 'When this creature enters, you gain 2 life.' } as never);
const food = compileCard({ name: 'Test Food Maker', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Create a Food token.' } as never);

function board(battlefield: string[]): GameState {
  let s: GameState = scenario(['Forest', 'Swamp', 'Grizzly Bears'], { p1: { hand: ['Test Food Maker', 'Kitchen Finks'], battlefield: ['Gilded Goose', ...battlefield] }, defs: [goose, finks, food] });
  s = passBoth(castAuto(s, 'Test Food Maker'));
  return act(s, { type: 'cast', player: 'p1', card: find(s, 'Kitchen Finks', 'hand') });
}

describe('Auto pay that sacrifices another permanent for mana', () => {
  it('Gilded Goose paying with a Food: the prompt says the Food is sacrificed', () => {
    const s = board(['Forest', 'Swamp']);
    expect(s.pending?.kind).toBe('payCost');
    expect((s.pending as { autoSacrifices?: string[] }).autoSacrifices).toEqual(['Food Token']);
    const { container } = renderPrompt(s);
    expect(container.querySelector('.prompt-auto-sacrifice')?.textContent).toBe('Auto pay sacrifices Food Token for mana. To keep it, choose Pay by hand.');
  });

  it('no warning when lands pay and the Food is kept', () => {
    const s = board(['Forest', 'Forest', 'Swamp']);
    expect(s.pending?.kind).toBe('payCost');
    expect((s.pending as { autoSacrifices?: string[] }).autoSacrifices).toBeUndefined();
    const { container } = renderPrompt(s);
    expect(container.querySelector('.prompt-auto-sacrifice')).toBeNull();
  });
});
