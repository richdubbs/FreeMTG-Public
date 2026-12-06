/**
 * edh-j-18 (Commander worker 18): the template data of parser/templates/zz-cloud/edh-j-18.json and the round's other changes: the group reading "each have base power and toughness, gain, and become"
 * (render/fold-edhj18.ts), "that target" of any target (render/refs.ts), "X can't be 0" of a flashback cost (actions/cast.ts), "the last chosen color" (parser/holes/filter.ts), the same-name condition
 * of Bazaar of Wonders (parser/holes/edhj18.ts), the untap replacement of Freyalise's Winds (core/steps.ts). Guards G3, G9 and G2 as the earlier rounds run them; examples are synthetic
 * (design 6.10). The behavior is in edh-j-18-scenarios.test.ts. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ18 from '../../../src/parser/templates/zz-cloud/edh-j-18.json';
import review from '../../m5/golden/cards/edh-j-18-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const EJ18 = edhJ18 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)
type Golden = { card: string; verified: string; expect?: string }[];
const goldenUsing = (id: string, file: Golden = review as Golden): string[] => file.filter((g) => new RegExp(`[ (]${id.replaceAll('.', '\\.')}[,);]`).test(g.verified)).map((g) => g.card);

/** The type line an example is printed on: a creature for a permanent's line (a trigger, "this creature"), else a sorcery. */
const typeOf = (text: string): string => (/^Flashback/.test(text) ? 'Sorcery' : /^If a permanent/.test(text) ? 'Enchantment' : /^Whenever|^When|^At the beginning|this creature|^\{/m.test(text) ? 'Creature — Beast' : /^Counter target/.test(text) ? 'Instant' : 'Instant');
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

const IDS = [
  'kw.edhj18.flashback.cost.xNotZero', 'sta.edhj18.untap.counter.removeInstead',
];

describe('edh-j-18 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-18.json, after zz-cloud/edh-f-9.json, before zz-cloud/edh-mana-keywords-1.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-18.json');
    expect(files.indexOf('zz-cloud/edh-j-18.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json')); // path order
    expect(files.indexOf('zz-cloud/edh-j-18.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status with its evidence, and is of version 8', () => {
    expect(EJ18.map((t) => t.id)).toEqual(IDS);
    for (const t of EJ18) {
      expect(t.id, t.id).toMatch(/^(eff|rid|kw|sta)\.edhj18\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.since, t.id).toBe(8);
      expect(t.status, t.id).toBe('stable');
    }
    for (const g of review as Golden) {
      expect(g.expect, g.card).toBe('full');
      expect(g.verified, g.card).toMatch(/CR \d{3}/);
    }
    // narrow wordings (one card of the index prints each as a whole line), stable on one hand-verified golden card plus these tests and the scenarios: a 6.9 deviation named in the round record
    expect(goldenUsing('kw.edhj18.flashback.cost.xNotZero')).toEqual(['Light Up the Night']);
    expect(goldenUsing('sta.edhj18.untap.counter.removeInstead')).toEqual(["Freyalise's Winds"]);
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of EJ18) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'except', "can't", 'would', 'then', 'when', 'also', 'whenever', 'and', 'all']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-j-18 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of EJ18) {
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

describe('edh-j-18 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of EJ18) {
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

describe('edh-j-18 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of EJ18) {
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





const levelWith = (type: string, cost: string, text: string): string =>
  compileCard({ name: 'Example Relic', layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard).automation.level;

describe('edh-j-18 "the last chosen color" (parser/holes/filter.ts, render/np.ts; CR 607.2d)', () => {
  const aura = (said: string): string => `Enchant creature\nAs this Aura enters, choose a color.\nPrevent all damage that would be dealt to enchanted creature by sources of the ${said}.`;
  it('"the last chosen color" is the same filter as "the chosen color" (a link keeps only its last value), and both are full', () => {
    expect(level('Enchantment — Aura', aura('last chosen color'))).toBe('full');
    expect(level('Enchantment — Aura', aura('chosen color'))).toBe('full');
    expect(same(json('Enchantment — Aura', aura('last chosen color')), json('Enchantment — Aura', aura('chosen color')))).toBe(true);
  });
  it('near misses: another ordinal, another kind of quality and no earlier choice are not this reading', () => {
    for (const said of ['first chosen color', 'last chosen type', 'last chosen creature type', 'next chosen color']) expect(level('Enchantment — Aura', aura(said)), said).not.toBe('full');
    expect(level('Enchantment — Aura', 'Enchant creature\nPrevent all damage that would be dealt to enchanted creature by sources of the last chosen color.')).not.toBe('full');
  });
});

describe('edh-j-18 "with the same name" of the spell cast (parser/holes/edhj18.ts, render/cond.ts, render/np.ts; CR 201.2, 608.2c)', () => {
  const trig = (tail: string): string => `Whenever a player casts a spell, counter it if ${tail}.`;
  const BOTH = 'a card with the same name is in a graveyard or a nontoken permanent with the same name is on the battlefield';
  it('the two-part condition, and each part alone, are full in a cast trigger', () => {
    for (const t of [BOTH, 'a card with the same name is in a graveyard', 'a nontoken permanent with the same name is on the battlefield']) expect(level('Enchantment', trig(t)), t).toBe('full');
  });
  it('the condition compares with the spell that was cast: sharesWith the event spell, any graveyard, any nontoken permanent', () => {
    const j = json('Enchantment', trig(BOTH));
    expect(j).toContain('"sharesWith":{"with":{"ref":"event","role":"spell"},"quality":"name"}');
    expect(j).toContain('"zone":"graveyard"');
    expect(j).toContain('"token":false');
  });
  it('near misses: "and", your own graveyard, another zone, the plural and a trigger about something other than a spell are not this reading', () => {
    for (const t of [
      'a card with the same name is in a graveyard and a nontoken permanent with the same name is on the battlefield', 'a card with the same name is in your graveyard', 'a card with the same name is in exile',
      'cards with the same name are in a graveyard', 'a card with the same name is in a graveyard or a nontoken permanent with the same name is in a graveyard',
    ]) expect(level('Enchantment', trig(t)), t).not.toBe('full');
    expect(level('Enchantment', `Whenever a creature enters, counter it if ${BOTH}.`), 'a creature entering is no spell to counter').not.toBe('full');
    expect(level('Enchantment', `Counter target spell if ${BOTH}.`), 'a spell that is not a trigger has no spell cast').not.toBe('full');
  });
});

describe('edh-j-18 "that target" of "any target" (render/refs.ts; CR 115.1, 608.2c)', () => {
  const T = (cond: string): string => `Example Relic deals X damage to any target. It deals X plus 1 damage instead if ${cond}.`;
  it('"that target is a creature or planeswalker" is full and reads the one target of the spell', () => {
    expect(levelWith('Sorcery', '{X}{R}', T('that target is a creature or planeswalker'))).toBe('full');
  });
  it('near misses: "those targets", "this target" and "any target" are not this reading', () => {
    for (const c of ['those targets are creatures or planeswalkers', 'this target is a creature or planeswalker', 'any target is a creature or planeswalker']) expect(levelWith('Sorcery', '{X}{R}', T(c)), c).not.toBe('full');
  });
});

describe('edh-j-18 "If you cast this spell this way, X can\'t be 0." of a flashback cost (types/ability.ts AlternativeCostDef.xMin, actions/cast.ts; CR 107.3, 601.2b, 702.34a)', () => {
  const fb = (cost: string, tail = " If you cast this spell this way, X can't be 0."): string => `Example Relic deals X damage to any target.\nFlashback--${cost}.${tail}`;
  it('is full with a flashback cost that pays X, and the keyword records the smallest X', () => {
    expect(levelWith('Sorcery', '{X}{R}', fb('{3}{R}, Remove X loyalty counters from among planeswalkers you control'))).toBe('full');
    expect(JSON.stringify(compileCard({ name: 'Example Relic', layout: 'normal', mana_cost: '{X}{R}', type_line: 'Sorcery', oracle_text: fb('{3}{R}, Remove X loyalty counters from among planeswalkers you control'), colors: [] } as OracleCard).faces)).toContain('"keyword":"flashback"');
  });
  it('near misses: another smallest X, another sentence, or no sentence at all are not this reading', () => {
    for (const tail of [" If you cast this spell this way, X can't be 1.", " If you cast this spell, X can't be 0.", " X can't be 0."]) expect(levelWith('Sorcery', '{X}{R}', fb('{3}{R}, Remove X loyalty counters from among planeswalkers you control', tail)), tail).not.toBe('full');
  });
});

describe('edh-j-18 the untap replacement of Freyalise\'s Winds (types/ability.ts rule untapCounterInstead, core/steps.ts; CR 502.3, 614.1a)', () => {
  const W = (said: string): string => `If a permanent with a wind counter on it would untap during its controller's untap step, ${said}`;
  it('is full and is a rule of the untap step for the wind counter', () => {
    expect(level('Enchantment', W('remove all wind counters from it instead.'))).toBe('full');
    expect(json('Enchantment', W('remove all wind counters from it instead.'))).toContain('"rule":"untapCounterInstead","counter":"wind"');
  });
  it('near misses: another kind, one counter, another step owner and another instruction are not this reading', () => {
    for (const t of [W('remove all stun counters from it instead.'), W('remove a wind counter from it instead.'), W('untap it instead.'), W('remove all wind counters from it.'), "If a permanent with a wind counter on it would untap during your untap step, remove all wind counters from it instead."]) expect(level('Enchantment', t), t).not.toBe('full');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-18 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-18 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    const verbatim = EJ18.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});
