/**
 * Commander group F, part 4, round edh-f-14 (2026-11-10): the round has no template of its own; it adds one lowering shape (parser/lower/choose.ts#thenTap) and one render
 * reading (render/program.ts, family choose-and-tap-it). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-f-14-review.json';
import { card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string) => parseCard(card('Test Card', 'Creature — Angel', text, { power: '3', toughness: '3' }), OPTS).faces[0]!;

describe('edh-f-14: "choose target <permanent> and tap it" announces the target and taps it (CR 115.1, 601.2c, 701.26a)', () => {
  it('is the same ability as "tap target ...", with "the chosen creature" naming the target afterwards', () => {
    const a = face("When ~ enters, choose target creature an opponent controls and tap it. If you control an artifact, the chosen creature doesn't untap during its controller's next untap step.");
    const b = face("When ~ enters, tap target creature an opponent controls. If you control an artifact, that creature doesn't untap during its controller's next untap step.");
    expect(fullyAutomated(a)).toBe(true);
    expect(fullyAutomated(b)).toBe(true);
    expect(jsonKey(a.abilities)).toBe(jsonKey(b.abilities));
  });
  it('another verb after the announcement, or no later sentence that names the target, is not read (the negative cases)', () => {
    expect(fullyAutomated(face("When ~ enters, choose target creature an opponent controls and untap it. If you control an artifact, the chosen creature gains haste until end of turn."))).toBe(false);
    expect(fullyAutomated(face('When ~ enters, choose target creature an opponent controls and tap it.'))).toBe(false);
    expect(fullyAutomated(face('When ~ enters, choose target creature an opponent controls and tap it. Draw a card.'))).toBe(false);
  });
  it('the golden entry of the round expects a full card', () => {
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
});
