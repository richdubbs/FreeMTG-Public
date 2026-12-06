/**
 * Commander group E, round edh-e-143 (EDHREC top 30,000, the unclaimed cards of lists edh-e-91, 140 and 141): the template data of
 * parser/templates/zz-cloud/edh-e-143.json (see the file) and the round's parser, activation and renderer changes. Guard G9 (design 6.8): every example lowers with its
 * template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON. Examples are synthetic wordings
 * (design 6.10). CR cites: CR 607.2a, 305.1, 601.3, 118.9, 701.20e, 406.3a (cited from the Comprehensive Rules of 2026-09-25; see the round record for the ones not re-read).
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE143 from '../../../src/parser/templates/zz-cloud/edh-e-143.json';
import review from '../../m5/golden/cards/edh-e-143-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhE143 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe143.permit.free.play.group.durLast': ['Extract Power'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parsedWith = (text: string, type = 'Enchantment') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;

describe('edh-e-143 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-e-143.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhe143.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhe143\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      const cards = golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
});

describe('edh-e-143 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const type = t.kind === 'effect' ? 'Sorcery' : 'Enchantment';
      const first = parsedWith(t.examples[0]!.text, type);
      for (const e of t.examples) {
        const f = parsedWith(e.text, type);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), e.text).toBe(true);
        expect(f.gate.every((g) => g.ok), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c, type);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

describe('edh-e-143 readings: the wordings the round opens, and what stays manual', () => {
  const auto = (text: string, type: string) => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };
  it('"look at the top card of each player\'s library, then exile those cards face down" and "play them without paying their mana costs for as long as they remain exiled" (CR 701.20e, 406.3a, 118.9, 611.2a)', () => {
    expect(auto("Look at the top card of each player's library, then exile those cards face down. You may play them without paying their mana costs for as long as they remain exiled.", 'Sorcery')).toBe(true);
    expect(auto('Exile the top two cards of target opponent\'s library. You may play those cards without paying their mana costs until end of turn.', 'Sorcery')).toBe(true);
  });
  it('negatives: an opponent\'s library alone, the rest of the sentence not understood, stay manual', () => {
    expect(auto("Look at the top card of each opponent's library, then exile those cards face down. You may play them without paying their mana costs for as long as they remain exiled.", 'Sorcery')).toBe(false);
    expect(auto("Look at the top card of each player's library, then exile those cards face down. You may play them without paying their mana costs and you lose 2 life.", 'Sorcery')).toBe(false);
  });
});
