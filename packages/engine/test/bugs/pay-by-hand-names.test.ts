/**
 * The "Pay by hand" source list reads each ability with the card's own name, not the "~" it is compiled with (CR 201.5): a pain land's
 * "Yavimaya Coast deals 1 damage to you." (CR 605.3a).
 */
import { describe, expect, it } from 'vitest';
import type { PayCostDecision } from '../../src/index';
import { synthetic } from '../m6/face-down/support';
import { act, find, scenario } from '../m3/scenario';

const COAST = synthetic('Yavimaya Coast', 'Land', '', '{T}: Add {C}.\n{T}: Add {G} or {U}. This land deals 1 damage to you.');
const DIV = synthetic('Test Divination', 'Sorcery', '{2}{U}', 'Draw two cards.');

describe('Pay by hand names the source in its ability text', () => {
  it('a pain land reads "Yavimaya Coast deals 1 damage to you." and no label keeps a "~"', () => {
    const s0 = scenario(['Island'], { defs: [COAST, DIV], p1: { hand: ['Test Divination'], battlefield: ['Yavimaya Coast', 'Island', 'Island'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Divination', 'hand', 'p1') });
    const d = s.pending as PayCostDecision;
    expect(d.kind).toBe('payCost');
    const labels = d.manaSources.map((m) => m.label);
    expect(labels.some((l) => l.includes('Yavimaya Coast deals 1 damage to you.'))).toBe(true);
    expect(labels.filter((l) => l.includes('~'))).toEqual([]);
  });
});
