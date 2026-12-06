/**
 * Paying by hand (CR 601.2h): the prompt says what the chosen mana still leaves to pay, for hybrid ({G/W}, CR 107.4e), monocolored hybrid ({2/W}) and {C}
 * (CR 107.4c) costs, and names the sources that can't pay for this at all with the reason (Pillar of the Paruns, CR 106.6).
 */
import { screen } from '@testing-library/react';
import type { CardDef, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { stillToPay } from '../../src/prompts/payCost';
import { act, click, find, renderPrompt, scenario } from './harness';

const PILLAR: CardDef = compileCard({ name: 'Pillar of the Paruns', layout: 'normal', mana_cost: '', type_line: 'Land', oracle_text: '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.', colors: [], keywords: [] } as unknown as OracleCard);

describe('stillToPay', () => {
  it('colored, hybrid, monocolored hybrid, {C}, {S} and generic symbols', () => {
    expect(stillToPay('{1}{G}', [])).toBe('{1}{G}');
    expect(stillToPay('{1}{G}', ['R'])).toBe('{G}');
    expect(stillToPay('{1}{G}', ['G'])).toBe('{1}');
    expect(stillToPay('{1}{G}', ['G', 'R'])).toBe('');
    expect(stillToPay('{1}{G/W}{G/W}', ['W'])).toBe('{1}{G/W}');
    expect(stillToPay('{1}{G/W}{G/W}', ['W', 'U'])).toBe('{G/W}');
    expect(stillToPay('{2/W}{2/W}{2/W}', ['W', 'R'])).toBe('{1}{2/W}');
    expect(stillToPay('{2/W}{2/W}{2/W}', ['W', 'R', 'R', 'R', 'R'])).toBe('');
    expect(stillToPay('{3}{C}', ['G', 'G', 'G', 'G'])).toBe('{C}');
    expect(stillToPay('{S}{S}', ['G'])).toBe('{S}');
    expect(stillToPay('{1}{R}', ['R'], [{ type: 'G' }])).toBe('');
  });
});

describe('PayCostPrompt by hand', () => {
  it('CR 601.2h: Grizzly Bears with Mountain chosen still needs {G}; with the Forest too, nothing', async () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Mountain', 'Plains'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    await click('Pay by hand');
    expect(screen.getByText(/^Still to pay/).textContent).toContain('Still to pay');
    await click(/^Mountain/);
    expect(document.querySelector('.prompt-still-owed [aria-label]')?.getAttribute('aria-label')).toBe('Mana cost: one green mana');
    await click(/^Forest/);
    expect(document.querySelector('.prompt-still-owed')?.textContent).toBe('The chosen mana covers the cost.');
  });
  it('CR 106.6: Pillar of the Paruns is named as a source whose mana cannot be spent on Grizzly Bears', () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { defs: [PILLAR], p1: { hand: ['Grizzly Bears'], battlefield: ['Pillar of the Paruns', 'Forest', 'Mountain', 'Plains'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    expect(document.querySelector('.prompt-unusable')?.textContent).toBe("The mana of Pillar of the Paruns can't be spent on this (a spending restriction).");
  });
});

describe('PayCostPrompt: a summoning-sick mana creature', () => {
  it('CR 302.6: a Llanowar Elves that arrived this turn is named with the reason', () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain', 'Plains', 'Llanowar Elves'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Mountain', 'Plains', { name: 'Llanowar Elves', since: 1 }] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    expect(document.querySelector('.prompt-unusable')?.textContent?.trim()).toBe("Llanowar Elves came under your control this turn, so its {T} mana abilities can't be used yet (summoning sickness).");
  });
});
