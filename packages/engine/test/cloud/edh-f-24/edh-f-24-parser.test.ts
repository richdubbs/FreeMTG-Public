/**
 * Commander group F, part 4, round edh-f-24 (2026-11-10): the round has no template of its own; it adds one object-filter field, `turnedFaceUpThisTurn` (types/ability.ts,
 * rules/history.ts, rules/filter.ts), its hole reading (parser/holes/filter.ts) and its words (render/np.ts). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-f-24-review.json';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string) => parseCard(card('Test Card', 'Creature — Dryad', text, { power: '1', toughness: '1' }), OPTS).faces[0]!;

describe('edh-f-24: "a creature you control that was turned face up this turn" (CR 701.40a, 708.8, 400.7)', () => {
  it('is a description with the history field `turnedFaceUpThisTurn`, which the engine has (capability filter:turnedFaceUpThisTurn)', () => {
    const f = face('Whenever a creature you control that was turned face up this turn deals combat damage to a player, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"turnedFaceUpThisTurn":true');
    expect(ENGINE_CAPABILITIES.has('filter:turnedFaceUpThisTurn')).toBe(true);
  });
  it('"was turned face down this turn" and "was turned face up" with no turn are not read (the negative cases)', () => {
    expect(fullyAutomated(face('Whenever a creature you control that was turned face down this turn deals combat damage to a player, draw a card.'))).toBe(false);
    expect(fullyAutomated(face('Whenever a creature you control that was turned face up deals combat damage to a player, draw a card.'))).toBe(false);
  });
  it('the golden entry of the round expects a full card', () => {
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
});
