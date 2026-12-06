/** The X question shows what the chosen X costs ("X = 2: you pay {2}{R}", CR 601.2f, 107.3a) and asks phones for the number keyboard. */
import { act as reactAct, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '@openmtg/engine';
import { act, click, find, renderPrompt, scenario } from './harness';

const costLine = (): string => {
  const p = document.querySelector('.prompt-number-cost');
  if (p === null) return '';
  return [...p.childNodes].map((n) => (n instanceof HTMLElement && n.dataset.symbol !== undefined ? `{${n.dataset.symbol}}` : n.textContent)).join('').replace(/\s+/g, ' ').trim();
};

describe('the X question (CR 107.3a, 601.2f)', () => {
  it('Fireball: the cost follows the chosen X, and is gone while the number is out of range', async () => {
    let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    renderPrompt(s);
    expect(costLine()).toBe('X = 0: you pay {R}');
    await click('Increase');
    await click('Increase');
    expect(costLine()).toBe('X = 2: you pay {2}{R}');
    await reactAct(async () => { fireEvent.change(screen.getByLabelText('Number'), { target: { value: '9' } }); });
    expect(costLine()).toBe('');
    expect(screen.getByRole('spinbutton', { name: 'Number' }).getAttribute('inputmode')).toBe('numeric');
  });
});

describe('the X question warns when the X life payment would lose the game (CR 119.4, 704.5a)', () => {
  const DELUGE = compileCard({ name: 'Toxic Deluge', layout: 'normal', mana_cost: '{2}{B}', type_line: 'Sorcery', colors: ['B'], oracle_text: 'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.' } as OracleCard);
  const warning = (): string => document.querySelector('.prompt-number-cost + .prompt-warning')?.textContent ?? '';
  it('Toxic Deluge at 2 life: no warning for X = 1, a warning for X = 2', async () => {
    let s = scenario(['Swamp'], { defs: [DELUGE], life: 2, p1: { hand: ['Toxic Deluge'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Toxic Deluge', 'hand') });
    renderPrompt(s);
    expect(costLine()).toBe('X = 0: you pay {2}{B}, Pay 0 life');
    await click('Increase');
    expect(warning()).toBe('');
    await click('Increase');
    expect(costLine()).toBe('X = 2: you pay {2}{B}, Pay 2 life');
    expect(warning()).toBe('Paying 2 life leaves you at 0 life: you would lose the game.');
  });
});
