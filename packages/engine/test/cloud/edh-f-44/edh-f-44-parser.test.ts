/**
 * Commander group F, part 4, round edh-f-44 (2026-11-10): the round has no template of its own; it adds one cost reading (parser/holes/cost.ts#counters: a choice between two
 * removals of one counter) and one render reading (render/costs.ts, family remove-counter-of-either-kind). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-f-44-review.json';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string) => parseCard(card('Test Card', 'Enchantment', text), OPTS).faces[0]!;

describe('edh-f-44: "Remove a <kind> counter or a <kind> counter from a <permanent>" as a cost (CR 118.3, 122.1, 602.2b)', () => {
  it('is a choice between two removals of one counter from a permanent of the same description', () => {
    const f = face('{2}, Remove a charge counter or a fade counter from an artifact you control: Draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"kind":"oneOf","options":[{"other":[{"kind":"removeCounters","counter":"charge","count":1,"filter":{"types":["Artifact"],"controller":"you"}}]},{"other":[{"kind":"removeCounters","counter":"fade","count":1,"filter":{"types":["Artifact"],"controller":"you"}}]}]}');
  });
  it('one kind only keeps the older single removal; two counters, the same kind twice, "from ~" or a permanent not said to be yours are not read as the choice (the negative cases)', () => {
    const one = JSON.stringify(face('{2}, Remove a charge counter from an artifact you control: Draw a card.').abilities);
    expect(one).not.toContain('"oneOf"');
    for (const w of ['Remove two charge counters or a fade counter from an artifact you control', 'Remove a charge counter or a charge counter from an artifact you control', 'Remove a charge counter or a fade counter from ~', 'Remove a charge counter or a fade counter from an artifact an opponent controls', 'Remove a charge counter or a fade counter from an artifact']) {
      expect(JSON.stringify(face(`{2}, ${w}: Draw a card.`).abilities), w).not.toContain('"oneOf"');
    }
  });
  it('the golden entry of the round expects a full card', () => {
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
});
