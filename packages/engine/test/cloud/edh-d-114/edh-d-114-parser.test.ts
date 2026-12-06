/**
 * edh-d-114 (Commander group D, own round 2026-11-09): the round's parser, lowering and renderer changes, with their negative cases (synthetic wordings, design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-d-114-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-d-114: "the number of colors among those creatures" is the group the pump itself names (CR 105.1, 608.2h, 611.2c)', () => {
  it('reads the pumped group as the colors counted', () => {
    const f = face('Sorcery', 'Wolf creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"power":{"q":"distinct","what":"colors","among":{"ref":"each","filter":{"types":["Creature"],"subtypes":["Wolf"],"controller":"you"}}}');
  });
  it('a group of targets named before is "those creatures" instead (the pumped group is only a candidate with no other plural group)', () => {
    const f = face('Sorcery', 'Tap up to two target creatures. Creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures.');
    expect(JSON.stringify(f.abilities)).toContain('"among":{"ref":"target","id":"t0"}');
  });
  it('"those cards" or a pump of something other than a group is not read so (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', 'Wolf creatures you control get +X/+X until end of turn, where X is the number of colors among those cards.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Target creature gets +X/+X until end of turn, where X is the number of colors among those creatures.'))).toBe(false);
  });
});

describe('edh-d-114: "for each opponent who controls one or more of those permanents" counts the returned permanents (CR 102.3, 400.7, 608.2h)', () => {
  it('after a return to the battlefield, the count reads the move\'s result (lower/returned-count.ts)', () => {
    const f = face('Sorcery', "Return up to two target creature cards from graveyards to the battlefield under their owners' control. You draw a card for each opponent who controls one or more of those permanents.");
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"as":"returned"');
    expect(s).toContain('"controlsIs":{"filter":{"is":{"ref":"bound","name":"returned"}},"op":">=","n":1}');
  });
  it('with nothing named before, "those permanents" has no antecedent (the negative case)', () => {
    expect(fullyAutomated(face('Sorcery', 'You draw a card for each opponent who controls one or more of those permanents.'))).toBe(false);
  });
});

describe('edh-d-114 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
