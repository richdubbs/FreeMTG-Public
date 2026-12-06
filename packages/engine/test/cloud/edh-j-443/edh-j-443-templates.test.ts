/**
 * Round edh-j-443: the template data of parser/templates/zz-cloud/edh-j-443.json (the replacement of a draw a cycling ability causes: exile until a card that shares a card type with the cycled
 * card, a free cast, the rest on the bottom). The behavior is in edh-j-443-scenarios.test.ts. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import round from '../../../src/parser/templates/zz-cloud/edh-j-443.json';
import review from '../../m5/golden/cards/edh-j-443-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = round as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parse = (text: string) => parseCard(card('Example Ooze', 'Enchantment', text), OPTS).faces[0]!;
const golden = review as { card: string; verified: string; expect?: string }[];

describe('edh-j-443 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-443.json, in path order) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-443.json');
    expect([...files].sort()).toEqual(files);
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has two or more examples and counter-examples, a status, version 9; ids are rep.edhj443.*', () => {
    expect(MECH.length).toBe(1);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^rep\.edhj443\./);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9 DEVIATION (named in the round record, owner\'s): the one-card template is stable on its golden card', () => {
    expect(MECH.every((t) => t.status === 'stable')).toBe(true);
    expect(golden.map((g) => g.card)).toContain('Unpredictable Cyclone');
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
});

describe('edh-j-443 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parse(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parse(e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = parse(c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
    it(`${t.id}: near misses (a land cycled card, another type word, another player, a mandatory cast) never give the example's JSON`, () => {
      const base = t.examples[0]!.text;
      const orig = parse(base);
      const swaps: [RegExp, string][] = [[/another nonland card/, 'another card'], [/shares a card type/, 'shares a color'], [/cause you to draw/, 'cause an opponent to draw'], [/may cast/, 'must cast'], [/in a random order/, 'in any order'], [/bottom/, 'top'], [/without paying its mana cost/, 'by paying its mana cost']];
      for (const [re, by] of swaps) {
        const m = base.replace(re, by);
        expect(m).not.toBe(base);
        const f = parse(m);
        expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
      }
    });
  }
});

describe('edh-j-443 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      const words = t.examples[0]!.text.split(' ');
      words.forEach((w, i) => {
        const lead = w.match(/^["\n]+/)?.[0] ?? '';
        const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
        const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
        const f = parse(mutated);
        expect(fullyAutomated(f) && !JSON.stringify(f.abilities).includes('"kind":"manual"'), mutated).toBe(false);
      });
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-443 design 6.10 (local index): synthetic examples', () => {
  it('no line of an example or counter-example is a line of a real card', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) lines.add(l.trim());
      }
    }
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});
