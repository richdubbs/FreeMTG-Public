/**
 * edh-d-117 (Commander group D, own round 2026-11-10): the round's parser, lowering and renderer changes, with their negative cases (synthetic wordings, design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-d-117-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-d-117: "whenever you activate an eternalize or embalm ability" (CR 702.128a, 702.129a, 602.2)', () => {
  it('is the activate event of either keyword, for you and for an opponent', () => {
    for (const w of ['Whenever you activate an eternalize or embalm ability, you gain 1 life.', 'Whenever an opponent activates an eternalize or embalm ability, you gain 1 life.']) {
      const f = face('Creature — Cleric', w);
      expect(fullyAutomated(f), w).toBe(true);
      expect(JSON.stringify(f.abilities), w).toContain('"ability":"eternalizeOrEmbalm"');
    }
  });
  it('"an eternalize ability" alone or "an embalm or exhaust ability" is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Cleric', 'Whenever you activate an eternalize ability, you gain 1 life.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Cleric', 'Whenever you activate an embalm or exhaust ability, you gain 1 life.'))).toBe(false);
  });
});

describe('edh-d-117: "if equipped creature didn\'t deal combat damage to a creature this turn, sacrifice it" (CR 603.4, 510.2, 301.5)', () => {
  it('the condition is the negated history of the attached creature and "it" is that creature', () => {
    const f = face('Artifact — Equipment', "At the beginning of your end step, if equipped creature didn't deal combat damage to a creature this turn, sacrifice it.\nEquip {2}");
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"source":{"is":{"ref":"attachedTo"}},"combat":true,"recipient":{"object":{"types":["Creature"]}}');
    expect(s).toContain('"op":"sacrifice","what":{"ref":"attachedTo"}');
  });
  it('"didn\'t deal combat damage to a player" and "didn\'t deal damage" are not read by it (the negative cases)', () => {
    expect(fullyAutomated(face('Artifact — Equipment', "At the beginning of your end step, if equipped creature didn't deal combat damage to a player this turn, sacrifice it.\nEquip {2}"))).toBe(false);
    expect(fullyAutomated(face('Artifact — Equipment', "At the beginning of your end step, if equipped creature didn't deal damage to a creature this turn, sacrifice it.\nEquip {2}"))).toBe(false);
  });
});

describe('edh-d-117: a bare "it" in a delayed trigger of a described object (CR 603.7c, 608.2c, 201.5)', () => {
  it('is the object the delayed event describes, beside only the ability\'s own object', () => {
    const f = face('Creature — Dragon', 'When ~ enters, until end of turn, whenever a creature an opponent controls is dealt damage, destroy it.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"op":"destroy","what":{"ref":"event","role":"object"}');
  });
  it('with a target of the creating sentence as another candidate it stays ambiguous (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Dragon', 'When ~ enters, tap target creature. Until end of turn, whenever a creature an opponent controls is dealt damage, destroy it.'))).toBe(false);
  });
});

describe('edh-d-117: two sacrifices of their choice followed by damage to that player (render/fold-edhe24.ts)', () => {
  it('"Target player sacrifices an enchantment and a creature of their choice. ~ deals 3 damage to that player." is automated; with a third instruction of another kind it is not said this way', () => {
    expect(fullyAutomated(face('Sorcery', 'Target player sacrifices an enchantment and a creature of their choice. ~ deals 3 damage to that player.'))).toBe(true);
    expect(fullyAutomated(face('Sorcery', 'Target player sacrifices an enchantment and a creature of their choice. ~ deals 3 damage to you.'))).toBe(false);
  });
});

describe('edh-d-117 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
