/**
 * Paying by hand with more mana than the cost (CR 601.2h): the prompt says what will be left in the mana pool and that unspent mana empties as the step
 * ends (CR 106.4, 500.5), and the line goes away once the extra source is clicked again.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { manaLeftOver } from '../../src/prompts/payCost';
import { act, click, find, renderPrompt, scenario } from './harness';

describe('manaLeftOver', () => {
  it('the mana beyond the cost, none while something is owed or the cost has X', () => {
    expect(manaLeftOver('{2}{U}', ['U', 'G', 'U', 'U'])).toHaveLength(1);
    expect(manaLeftOver('{2}{U}', ['U', 'U', 'U'])).toEqual([]);
    expect(manaLeftOver('{2}{U}', ['G', 'G'])).toEqual([]);
    expect(manaLeftOver('{1}{G}', ['G', 'R'], [{ type: 'W' }])).toEqual(['R']);
    expect(manaLeftOver('{X}{R}', ['R', 'R'])).toEqual([]);
  });
});

describe('PayCostPrompt by hand: picking too much', () => {
  it('Grizzly Bears with Forest, Mountain and Plains all picked: "{W} will be left in your mana pool"; unpicking the Plains removes it', async () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Mountain', 'Plains'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    await click('Pay by hand');
    await click(/^Forest/);
    await click(/^Mountain/);
    expect(document.querySelector('.prompt-left-over')).toBeNull();
    await click(/^Plains/);
    const line = document.querySelector('.prompt-left-over')?.textContent ?? '';
    expect(line).toContain('will be left in your mana pool');
    expect(line).toContain('Unspent mana empties when the step ends');
    expect(screen.getByText(/more than the cost/)).toBeTruthy();
    await click(/^Plains/);
    expect(document.querySelector('.prompt-left-over')).toBeNull();
  });
});
