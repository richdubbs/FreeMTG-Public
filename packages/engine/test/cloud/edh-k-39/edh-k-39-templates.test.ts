/**
 * edh-k-39 (code edhk39): the template file parser/templates/zz-cloud/edh-k-39.json, the Cond reading "any of those cards shares a card type with that spell" (parser/holes/edhk39.ts) and the
 * sentence join of the free cast's "If you don't cast it this way" (parser/lower/join-edhk39.ts). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import edhK39 from '../../../src/parser/templates/zz-cloud/edh-k-39.json';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhK39 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (c: ReturnType<typeof card>) => parseCard(c, OPTS).faces[0]!;
const parsed = (text: string) => face(card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }));

describe('edh-k-39 template file', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-k-39.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules and has two or more examples and counter-examples', () => {
    for (const t of MECH) {
      expect(t.id).toMatch(/\.edhk39\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
    }
  });
  it('every example lowers with the template and every counter-example does not give the same automated JSON', () => {
    const t = MECH[0]!;
    const spellFace = (text: string) => face(card('Example Spell', 'Sorcery', text));
    const first = spellFace(t.examples[0]!.text);
    for (const e of t.examples) expect(spellFace(e.text).templatesUsed.includes(t.id) || automated(spellFace(e.text).abilities), e.text).toBe(true);
    for (const c of t.counterExamples) expect(fullyAutomated(spellFace(c)) && jsonKey(spellFace(c).abilities) === jsonKey(first.abilities), c).toBe(false);
  });
});

describe('CR 205.2a, 608.2c: "if any of those cards shares a card type with that spell" (the revealed cards against the spell cast)', () => {
  const gandalf = (cond: string): string => `Whenever you cast a spell with mana value 5 or greater, each opponent reveals the top card of their library. If ${cond}, each opponent draws a card. Otherwise, you draw a card.`;
  it('is one reading: some revealed card shares a card type with the spell', () => {
    const f = parsed(gandalf('any of those cards shares a card type with that spell'));
    expect(fullyAutomated(f)).toBe(true);
  });
  it('is not read for the near misses (another object, all of the cards, another quality)', () => {
    expect(fullyAutomated(parsed(gandalf('any of those cards shares a card type with that creature')))).toBe(false);
    expect(fullyAutomated(parsed(gandalf('all of those cards share a card type with that spell')))).toBe(false);
    expect(fullyAutomated(parsed(gandalf('any of those cards shares a color with that spell')))).toBe(false);
    expect(fullyAutomated(parsed(gandalf('any of those cards shares a card type with each spell')))).toBe(false);
  });
});

describe('"If you don\'t cast it this way, you may cast it this turn" after the free cast of an exiled card (join edh-k-39)', () => {
  const rashmi = (second: string): string => `Whenever you cast your first spell during each of your turns, exile the top card of target opponent's library and create a Treasure token. Then you may cast the exiled card without paying its mana cost if it's a spell with mana value less than the number of artifacts you control. ${second}`;
  it('reads both "it" of the second sentence as the exiled card', () => {
    expect(fullyAutomated(parsed(rashmi("If you don't cast it this way, you may cast it this turn.")))).toBe(true);
  });
  it('is only this exact pair of sentences (another sentence keeps the old reading)', () => {
    expect(fullyAutomated(parsed(rashmi("If you don't cast it this way, you may cast it until the end of your next turn.")))).toBe(false);
  });
});
