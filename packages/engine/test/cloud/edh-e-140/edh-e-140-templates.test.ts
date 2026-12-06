/**
 * Commander group E, round edh-e-140 (EDHREC top 30,000, the unclaimed cards of lists edh-e-123, 133 and 134): the template data of
 * parser/templates/zz-cloud/edh-e-140.json (see the file) and the round's parser, activation and renderer changes. Guard G9 (design 6.8): every example lowers with its
 * template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON. Examples are synthetic wordings
 * (design 6.10). CR cites: CR 113.6m, 113.6j, 400.7, 701.9a (cited from the Comprehensive Rules of 2026-09-25; see the round record for the ones not re-read).
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE140 from '../../../src/parser/templates/zz-cloud/edh-e-140.json';
import review from '../../m5/golden/cards/edh-e-140-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhE140 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe140.return.objFromYourGraveyardToHand': ['Pitchstone Wall'],
  'eff.edhe140.put.self.exile.bf.tapped': ['Torrent Elemental'],
  'eff.edhe140.return.self.gyOrExile.bf.tapped': ['Mister Immortal'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = { 'eff.edhe140.return.objFromYourGraveyardToHand': 'Creature — Wall' };
const parsedWith = (text: string, type = 'Creature — Elemental') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;

describe('edh-e-140 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-e-140.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhe140.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhe140\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      const cards = golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
});

describe('edh-e-140 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Elemental';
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

describe('edh-e-140 readings: the wordings the round opens, and what stays manual', () => {
  const auto = (text: string, type: string) => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };
  it('"the discarded card" names the card of "Whenever you discard a card" (CR 701.9a, 400.7)', () => {
    expect(auto('Whenever you discard a card, return the discarded card from your graveyard to your hand.', 'Creature — Wall')).toBe(true);
    expect(auto('Whenever you discard a card, you may sacrifice this creature. If you do, return the discarded card from your graveyard to your hand.', 'Creature — Wall')).toBe(true);
  });
  it('negatives: the discard of another player, and a zone that is not the graveyard, stay manual', () => {
    expect(auto('Whenever an opponent discards a card, return the discarded card from your graveyard to your hand.', 'Creature — Wall')).toBe(false);
    expect(auto('Whenever you discard a card, return the discarded card from exile to your hand.', 'Creature — Wall')).toBe(false);
  });
  it('an activated ability that functions in exile (CR 113.6m, 113.6j): "Put ~ from exile onto the battlefield tapped" is automated, a cost or effect naming two zones stays manual', () => {
    expect(auto('{4}{G}: Put ~ from exile onto the battlefield tapped. Activate only as a sorcery.', 'Creature — Elemental')).toBe(true);
    expect(auto('{1}{U}: Return ~ from your graveyard or from exile to the battlefield tapped.', 'Creature — Hero')).toBe(true);
    expect(auto('{1}{U}, Discard ~: Put ~ from exile onto the battlefield tapped.', 'Creature — Elemental')).toBe(false);
    expect(auto('{1}{U}: Return ~ from your hand or from exile to the battlefield tapped.', 'Creature — Hero')).toBe(false);
  });
});
