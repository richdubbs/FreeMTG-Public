/**
 * edh-e-86 (Commander effort, group E, leftovers; code edhe86): the template data of parser/templates/zz-cloud/edh-e-86.json and the round's other changes: the guarded bounce
 * "Return target creature to its owner's hand if its power is less than ~'s power" and the guarded bounce or exile of a target right after a trigger or inside a "you may"
 * (render/steps.ts: the condition after the instruction, the target is "its"), the artifact-creature form of the choice made as a permanent enters (render/stat.ts), and the two promotions
 * (rep.edhv55.dies.returnHand, eff.edhv59.discard.anyNumber.atRandom: made stable on a hand-verified golden card with played scenarios). Guard G9 and G2 as the earlier rounds run them;
 * examples are synthetic (design 6.10). The behavior is in edh-e-86-scenarios.test.ts.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE86 from '../../../src/parser/templates/zz-cloud/edh-e-86.json';
import review from '../../m5/golden/cards/edh-e-86-review.json';
import c55 from '../../m5/golden/cards/edh-c-55-review.json';
import c59 from '../../m5/golden/cards/edh-c-59-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const E86 = edhE86 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
type Golden = { card: string; verified: string; expect?: string }[];
const goldenUsing = (id: string, file: Golden): string[] => file.filter((g) => new RegExp(`[ (]${id.replaceAll('.', '\\.')}[,);]`).test(g.verified)).map((g) => g.card);
const typeOf = (text: string): string => (/^Whenever|^When|^At the beginning|this creature/m.test(text) ? 'Creature — Beast' : /^As ~ enters/.test(text) ? 'Artifact Creature — Shapeshifter' : 'Sorcery');
const face = (text: string, typeLine?: string) => {
  const type = typeLine ?? typeOf(text);
  return parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : undefined), OPTS).faces[0]!;
};
const understood = (f: ReturnType<typeof face>): boolean => automated(f.abilities) && f.gate.every((g) => g.ok) && f.diagnostics.every((d) => d.level !== 'manual' || d.code === 'experimental');

describe('edh-e-86 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-86.json) in path order and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-86.json');
    expect(files.indexOf('zz-cloud/edh-e-86.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-8.json'));
    expect(files.indexOf('zz-cloud/edh-e-86.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-9.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has two or more examples and three counter-examples, is stable on its one golden card', () => {
    expect(E86.map((t) => t.id)).toEqual(['eff.edhe86.return.hand.if', 'rep.edhe86.enters.becomesChoiceOf3.artifactAdded']);
    for (const t of E86) {
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(3);
      expect(t.status, t.id).toBe('stable');
    }
    for (const g of review as Golden) expect(g.expect, g.card).toBe('full');
    // narrow wordings (one card of the index prints each), stable on one hand-verified golden card plus these tests and the scenarios: a 6.9 deviation named in the round record
    expect(goldenUsing('eff.edhe86.return.hand.if', review as Golden)).toEqual(['Sage-Eye Avengers']);
    expect(goldenUsing('rep.edhe86.enters.becomesChoiceOf3.artifactAdded', review as Golden)).toEqual(['Primal Clay']);
    // the promotions: the experimental templates of edh-c-55 and edh-c-59 are stable now on their one golden card each (their rounds' tests read these files)
    expect(goldenUsing('rep.edhv55.dies.returnHand', c55 as Golden)).toEqual(["Necromancer's Magemark"]);
    expect(goldenUsing('eff.edhv59.discard.anyNumber.atRandom', c59 as Golden)).toEqual(['Rites of Initiation']);
    const promoted = TEMPLATE_SET.filter((t) => t.id === 'rep.edhv55.dies.returnHand' || t.id === 'eff.edhv59.discard.anyNumber.atRandom');
    expect(promoted.map((t) => t.status)).toEqual(['stable', 'stable']);
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of E86) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'except', "can't", 'would', 'then', 'when', 'also', 'whenever', 'and', 'in addition']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-e-86 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of E86) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = face(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = face(e.text);
        expect(f.templatesUsed, e.text).toContain(t.id);
        expect(understood(f), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)} ${JSON.stringify(f.gate)}`).toBe(true);
        expect(fullyAutomated(f), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = face(c, typeOf(t.examples[0]!.text));
        expect(understood(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

describe('edh-e-86 renderer: the guarded bounce or exile of a target after a trigger and inside "you may"', () => {
  const ok = (text: string, type = 'Creature — Beast'): boolean => { const f = face(text, type); return understood(f) && fullyAutomated(f); };
  it('after a trigger, the condition follows the instruction and says "its" (CR 608.2c)', () => {
    expect(ok('Whenever ~ attacks, return target creature to its owner\'s hand if its power is less than ~\'s power.')).toBe(true);
    expect(ok('Whenever ~ attacks, exile target creature if its power is less than 3.')).toBe(true);
    expect(ok('Whenever ~ attacks, you may return target creature to its owner\'s hand if its power is less than 3.')).toBe(true);
  });
  it('as a spell and at the upkeep it is the same reading as before', () => {
    expect(ok('Return target creature to its owner\'s hand if its power is less than 3.', 'Sorcery')).toBe(true);
    expect(ok('At the beginning of your upkeep, you may return target creature to its owner\'s hand if its power is less than 3.', 'Enchantment')).toBe(true);
  });
  it('negative: a bounce to the library, or "unless", is not this reading', () => {
    expect(ok('Whenever ~ attacks, return target creature to its owner\'s library if its power is less than 3.')).toBe(false);
    expect(ok('Whenever ~ attacks, return target creature to its owner\'s hand unless its power is less than 3.')).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-86 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-86 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|Equipment|spell|card|Saga)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = E86.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});
