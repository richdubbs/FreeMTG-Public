/**
 * Round edh-j-401: the template file zz-cloud/edh-j-401.json (design 6.3, 6.8, 6.9): loaded, unique ids, cites, examples and counter-examples (G9), the critical word of G3, and
 * the narrow-wording deviation (stable on the one card that prints it).
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ401 from '../../../src/parser/templates/zz-cloud/edh-j-401.json';
import review from '../../m5/golden/cards/edh-j-401-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhJ401 as Template[];
const NARROW: Readonly<Record<string, readonly string[]>> = { 'sta.edhj401.creatures.cantAttackPlayerUnlessActed': ['Arboria'] };
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parsedWith = (text: string) => parseCard(card('Example Relic', 'Enchantment', text), OPTS).faces[0]!;

describe('edh-j-401 template file', () => {
  it('is loaded (zz-cloud/edh-j-401.json, after edh-j-40.json, before edh-j-5.json) and the set is valid', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files.indexOf('zz-cloud/edh-j-401.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-40.json'));
    expect(files.indexOf('zz-cloud/edh-j-401.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-5.json'));
    expect(new Set(TEMPLATE_SET.map((t) => t.id)).size).toBe(TEMPLATE_SET.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('cites rules, has two examples-or-more counter-examples, a status, version 8; stable only with its evidence', () => {
    for (const t of MECH) {
      expect(t.id).toMatch(/^sta\.edhj401\./);
      for (const cr of t.cr) expect(cr).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length).toBeGreaterThanOrEqual(1);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect(t.since).toBe(8);
      const golden = review as { card: string; verified: string; expect?: string }[];
      for (const n of NARROW[t.id] ?? []) expect(golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card)).toContain(n);
    }
  });
  it('guard G3: "unless" and "can\'t" are listed in consumes', () => {
    for (const t of MECH) expect(t.consumes ?? []).toEqual(expect.arrayContaining(["can't", 'unless']));
  });
});

describe('edh-j-401 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities)).toBe(true);
        expect(f.gate.every((g) => g.ok), JSON.stringify(f.gate)).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
    it(`${t.id}: a changed word never gives the example's JSON`, () => {
      const text = t.examples[0]!.text;
      const first = parsedWith(text);
      for (const m of [text.replace('cast a spell', 'cast two spells'), text.replace('nontoken', 'token'), text.replace('their last turn', 'this turn'), text.replace('a player', 'an opponent'), text.replace(/\.$/, ' unless it is blue.'), text.replace(/\.$/, ' instead.')]) {
        const f = parsedWith(m);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), m).toBe(false);
      }
    });
  }
});
