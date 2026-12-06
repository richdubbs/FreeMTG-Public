/**
 * Auto pay with mana that hurts (CR 601.2g-h, 119.4): the payment prompt says, before Auto pay is chosen, how much life it costs and where from (Mana Confluence,
 * a pain land's colored mana), and says nothing when painless mana pays.
 */
import type { CardDef, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { act, find, renderPrompt, scenario } from './harness';

const card = (name: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '', type_line: 'Land', oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
const CONFLUENCE = card('Mana Confluence', '{T}, Pay 1 life: Add one mana of any color.');
const ADARKAR = card('Adarkar Wastes', '{T}: Add {C}.\n{T}: Add {W} or {U}. Adarkar Wastes deals 1 damage to you.');

describe('PayCostPrompt: what auto pay costs in life', () => {
  it('Grizzly Bears with Island and Mana Confluence: "Auto pay costs you 1 life (from Mana Confluence ...)"', () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Island'], { defs: [CONFLUENCE], p1: { hand: ['Grizzly Bears'], battlefield: ['Island', 'Mana Confluence'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    expect(document.querySelector('.prompt-auto-life')?.textContent).toBe('Auto pay costs you 1 life (from Mana Confluence). To choose the mana yourself, choose Pay by hand.');
  });
  it('Grizzly Bears with two Forests and Adarkar Wastes: the Forests pay, no warning', () => {
    const s0 = scenario(['Grizzly Bears', 'Forest'], { defs: [ADARKAR], p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Adarkar Wastes'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    expect(document.querySelector('.prompt-auto-life')).toBeNull();
  });
});
