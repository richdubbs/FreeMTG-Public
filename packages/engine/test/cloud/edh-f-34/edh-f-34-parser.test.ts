/**
 * Commander group F, part 4, round edh-f-34 (2026-11-10): the round has no template of its own; it adds one static-sentence pronoun rule (parser/lower/static-anaphora.ts
 * #resolveStaticTopCard) and one render reading (render/np.ts, family that-card-top-of-library). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-f-34-review.json';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string) => parseCard(card('Test Card', 'Artifact', text), OPTS).faces[0]!;

describe('edh-f-34: "that card" in a static ability whose condition is about the top card of your library (CR 611.3a, 608.2c, 401.1)', () => {
  it('is that top card: the description compares with the same reference the condition tests', () => {
    const f = face('As long as the top card of your library is a land card, creatures you control that share a color with that card get +1/+1.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"sharesWith":{"with":{"ref":"topCards","player":{"ref":"you"},"count":1},"quality":"color"}');
    expect(s).not.toContain('$anaphor');
  });
  it('with no such condition, or with another pronoun, the sentence stays manual (the negative cases)', () => {
    expect(fullyAutomated(face('Creatures you control that share a color with that card get +1/+1.'))).toBe(false);
    expect(fullyAutomated(face('As long as you control an artifact, creatures you control that share a color with that card get +1/+1.'))).toBe(false);
    expect(fullyAutomated(face('As long as the top card of your library is a land card, creatures you control that share a color with it get +1/+1.'))).toBe(false);
  });
  it('the golden entry of the round expects a full card', () => {
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
});
