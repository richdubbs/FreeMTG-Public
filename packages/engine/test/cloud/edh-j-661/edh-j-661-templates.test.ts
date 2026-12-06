/**
 * edh-j-661 (Commander effort, replacement round of group B/D, round 661): the template data of parser/templates/zz-cloud/edh-j-661.json and the round's other changes (the letter
 * count of `stickerCount`, parser/holes/edhj9.ts; the static reading of it, statics/match.ts; "this Aura" of a card that becomes an Aura, parser/front/selfref.ts; the fold of
 * render/fold-edhj661.ts). Guard G9 and G2 as the earlier rounds run them; examples are synthetic (design 6.10). The behavior is in edh-j-661-scenarios.test.ts.
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ661 from '../../../src/parser/templates/zz-cloud/edh-j-661.json';
import review from '../../m5/golden/cards/edh-j-661-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const EJ661 = edhJ661 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)
type Golden = { card: string; verified: string; expect?: string }[];
const goldenUsing = (id: string, file: Golden = review as Golden): string[] => file.filter((g) => new RegExp(`[ (]${id.replaceAll('.', '\\.')}[,);]`).test(g.verified)).map((g) => g.card);

/** The type line an example is printed on: a creature for a permanent's line (a trigger, "this creature"), else a sorcery. */
const typeOf = (text: string): string => (/^When ~ enters/.test(text) ? 'Enchantment' : /^Whenever|^When|^At the beginning|this creature|^\{/m.test(text) ? 'Creature — Beast' : /^Counter target/.test(text) ? 'Instant' : 'Sorcery');
const face = (text: string, typeLine?: string) => {
  const type = typeLine ?? typeOf(text);
  return parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : undefined), OPTS).faces[0]!;
};
const understood = (f: ReturnType<typeof face>): boolean => automated(f.abilities) && f.gate.every((g) => g.ok) && f.diagnostics.every((d) => d.level !== 'manual' || d.code === 'experimental');
const compiled = (type: string, text: string, name = 'Example Relic') =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(type.includes('Creature') ? { power: '2', toughness: '2' } : {}) } as OracleCard);
const level = (type: string, text: string, name?: string): string => compiled(type, text, name).automation.level;
const json = (type: string, text: string, name?: string): string => JSON.stringify(compiled(type, text, name).faces);
const strip = (a: string): string => a.replace(/"oracleText":"[^"]*"/g, '').replace(/"text":"[^"]*"/g, '').replace(/"src":\[[^\]]*\]/g, '');
const same = (a: string, b: string): boolean => strip(a) === strip(b);

const IDS = ['eff.edhj661.mayPutNameSticker.thenBecomesAura'];

describe('edh-j-661 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-661.json, after zz-cloud/edh-f-9.json, before zz-cloud/edh-mana-keywords-1.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-661.json');
    expect(files.indexOf('zz-cloud/edh-j-661.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json')); // path order
    expect(files.indexOf('zz-cloud/edh-j-661.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status with its evidence, and is of version 9', () => {
    expect(EJ661.map((t) => t.id)).toEqual(IDS);
    for (const t of EJ661) {
      expect(t.id, t.id).toMatch(/^(eff|rid|trg)\.edhj661\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.since, t.id).toBe(9);
      expect(t.status, t.id).toBe('stable');
    }
    for (const g of review as Golden) {
      expect(g.expect, g.card).toBe('full');
      expect(g.verified, g.card).toMatch(/CR \d{3}/);
    }
    // narrow wordings (one card of the index prints them as a whole line), stable on one hand-verified golden card plus these tests and the scenarios: a 6.9 deviation named in the round record
    expect(goldenUsing('eff.edhj661.mayPutNameSticker.thenBecomesAura')).toEqual(['Last Voyage of the _____']);
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of EJ661) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'except', "can't", 'would', 'then', 'when', 'also', 'whenever', 'and', 'all']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-j-661 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of EJ661) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = face(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = face(e.text);
        expect(f.templatesUsed, e.text).toContain(t.id);
        expect(understood(f), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)} ${JSON.stringify(f.gate)}`).toBe(true);
        expect(fullyAutomated(f), e.text).toBe(true);
        if (e.expect !== undefined) expect(bare(f.abilities), e.text).toEqual(e.expect);
      }
      for (const c of t.counterExamples) {
        const f = face(c, typeOf(t.examples[0]!.text));
        expect(understood(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

/** Near-miss mutations of one example (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} twice.`];
  const swaps: [RegExp, string][] = [
    [/\bgraveyard\b/, 'library'], [/\bonto the battlefield\b/, 'into their hand'], [/\bto their owner's hand\b/, 'to your hand'], [/\bunless they\b/, 'if they'], [/\bat random\b/, 'at the top'],
    [/\bfrom their graveyard\b/, 'from their hand'], [/\bto your hand\b/, 'to your graveyard'], [/\ball\b/, 'a'], [/\bon top\b/, 'on the bottom'], [/\band\/or\b/, 'or'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-661 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of EJ661) {
    it(`${t.id}: an appended condition, or a swapped key word, never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = face(e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = face(m, typeOf(e.text));
          expect(understood(f) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    });
  }
});

describe('edh-j-661 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of EJ661) {
    it(`${t.id}: replacing any one word of the template's sentence by an invented word makes the card not understood`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^\{/.test(w)) return; // a mana symbol is not a word
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any name (CR 122.1)
          const end = w.match(/[.,"]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(understood(face(mutated, typeOf(e.text))), mutated).toBe(false);
        });
      }
    }, 120_000); // one parse per word of every example: over the default 5 s on the combined copy
  }
});


describe('edh-j-661 readings: the letters of a name sticker (CR 123.6) and "this Aura" of an enchantment that becomes one (CR 303.4)', () => {
  const aura = (line: string, type = 'Enchantment — Aura') => compiled(type, `Enchant creature\n${line}`);
  it('"for each name sticker on this Aura with N or more / N or fewer letters" is a stickerCount with the letter bound, in a static ability', () => {
    expect(JSON.stringify(aura('Enchanted creature gets +1/+0 for each name sticker on this Aura with five or more letters.').faces)).toContain('"q":"stickerCount","of":{"ref":"self"},"kind":"name","minLetters":5');
    expect(JSON.stringify(aura('Enchanted creature gets +1/+0 for each name sticker on this Aura with five or fewer letters.').faces)).toContain('"q":"stickerCount","of":{"ref":"self"},"kind":"name","maxLetters":5');
  });
  it('near misses stay manual: another kind of sticker, another object, a bare "letters", a count of stickers with a different measure', () => {
    for (const line of [
      'Enchanted creature gets +1/+0 for each art sticker on this Aura with five or more letters.',
      'Enchanted creature gets +1/+0 for each name sticker on enchanted creature with five or more letters.',
      'Enchanted creature gets +1/+0 for each name sticker on this Aura with five letters.',
      'Enchanted creature gets +1/+0 for each name sticker on this Aura with five or more words.',
      'Enchanted creature gets +1/+0 for each name sticker on this Aura with more than five letters.',
    ]) expect(aura(line).automation.level, line).not.toBe('full');
  });
  it('"this Aura" means the card itself only when the enchantment says it becomes an Aura with enchant (a plain enchantment has no "this Aura")', () => {
    const plain = compiled('Enchantment', 'Enchanted creature gets +1/+0 for each name sticker on this Aura with five or more letters.');
    expect(plain.automation.level).not.toBe('full');
  });
});


const index = localIndex();

describe.skipIf(index === null)('edh-j-661 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-661 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    const verbatim = EJ661.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});
