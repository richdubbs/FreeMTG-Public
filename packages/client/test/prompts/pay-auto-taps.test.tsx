/** The payment prompt names the sources Auto pay would use before the player picks it ("Auto pay will use: Forest and Forest."), CR 601.2g-h. */
import { compileCard, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { act, find, renderPrompt, scenario } from './harness';

const two = compileCard({ name: 'Test Two', layout: 'normal', mana_cost: '{2}', type_line: 'Artifact', oracle_text: '' } as never);
const blue = compileCard({ name: 'Test U Spell', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', oracle_text: 'Draw a card.' } as never);

function paying(battlefield: string[]): GameState {
  const s = scenario(['Island', 'Forest'], { p1: { hand: ['Test Two', 'Test U Spell'], battlefield }, defs: [two, blue] });
  return act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Two', 'hand') });
}

describe('Auto pay preview', () => {
  it('names the lands Auto pay will use, keeping the Island for the blue card', () => {
    const s = paying(['Island', 'Forest', 'Forest']);
    expect(s.pending?.kind).toBe('payCost');
    const { container } = renderPrompt(s);
    expect(container.querySelector('.prompt-auto-taps')?.textContent).toBe('Auto pay will use: Forest and Forest. To choose other sources, choose Pay by hand.');
  });
});
