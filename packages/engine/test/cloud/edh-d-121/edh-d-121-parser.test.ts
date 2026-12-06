/**
 * edh-d-121 (Commander group D, own round 2026-11-10): the round's template and lowering pass, with their negative cases (synthetic wordings, design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-d-121-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-d-121: "Exile up to two creature cards put into graveyards this way." after a mill (CR 701.17a, 608.2c-d)', () => {
  it('the mill names what it milled; the choice is among those cards still in a graveyard; the exile names what it exiled', () => {
    const f = face('Sorcery', 'Each player mills three cards. Exile up to two creature cards put into graveyards this way. Create an X/X blue Zombie creature token, where X is the total power of the cards exiled this way.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('{"op":"mill","who":{"ref":"each","who":"player"},"count":3,"as":"milledThisWay"}');
    expect(s).toContain('"from":{"ref":"each","filter":{"types":["Creature"],"is":{"ref":"bound","name":"milledThisWay"},"zone":"graveyard"}},"min":0,"max":2');
    expect(s).toContain('"sum":true');
  });
  it('with no mill right before it the sentence is not automated (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', 'Exile up to two creature cards put into graveyards this way.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Each player mills three cards. You gain 1 life. Exile up to two creature cards put into graveyards this way.'))).toBe(false);
  });
});

describe('edh-d-121 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
