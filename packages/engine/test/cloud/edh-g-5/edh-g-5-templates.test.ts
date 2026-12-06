/**
 * Commander group B/D, worker edh-g-5: the template data of parser/templates/zz-cloud/edh-g-5.json (see the file) and the round's parser, lowering and renderer changes. Guard G9
 * (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON. Examples
 * are synthetic wordings (design 6.10). CR cites (from memory: the round record lists them as unverified): 613.4b, 208.1, 604.1, 604.3, 701.23a-b, 404.1, 109.4, 601.2c, 601.2f, 602.2b,
 * 106.1, 614.15, 608.2c, 707.2, 111.1.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import edhG5 from '../../../src/parser/templates/zz-cloud/edh-g-5.json';
import review from '../../m5/golden/cards/edh-g-5-review.json';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhG5 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhg5.asLongAs.ptEachEqual': ["Gaea's Liege"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = { 'sta.edhg5.asLongAs.ptEachEqual': 'Creature — Treefolk' };
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const level = (text: string, type: string): string => compileCard(card('Example Plan', type, text)).automation.level;

describe('edh-g-5 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-g-5.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhg5.*; narrow ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhg5\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect(Object.keys(NARROW), t.id).toContain(t.id);
      const cards = golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
  it('design 6.10: no example or counter-example is a real Oracle line (against the local index, when there is one)', () => {
    const index = join(process.env['OPENMTG_CACHE_DIR'] ?? join(process.cwd(), '.cache/scryfall'), 'cards.jsonl');
    if (!existsSync(index)) return;
    const norm = (x: string): string => x.toLowerCase().replace(/\s+/g, ' ').trim();
    const lines = new Set<string>();
    for (const row of readFileSync(index, 'utf8').split('\n')) {
      if (row === '') continue;
      const c = JSON.parse(row) as { name: string; oracle_text?: string; card_faces?: { name: string; oracle_text?: string }[] };
      for (const f of [c, ...(c.card_faces ?? [])]) for (const l of (f.oracle_text ?? '').split('\n')) lines.add(norm(l.split(f.name).join('~')));
    }
    for (const t of MECH) for (const x of [...t.examples.map((e) => e.text), ...t.counterExamples]) expect(lines.has(norm(x)), `${t.id}: ${x}`).toBe(false);
  });
});

describe('edh-g-5 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Angel';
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

describe('edh-g-5 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
  for (const t of MECH) {
    it(`${t.id}`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Angel';
      const text = t.examples[0]!.text;
      const base = jsonKey(parsedWith(text, type).abilities);
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) {
        const w = words[i]!;
        if (!/^[A-Za-z']+[.,]?$/.test(w)) continue;
        const mutated = [...words.slice(0, i), w.replace(/^[A-Za-z']+/, 'zorblax'), ...words.slice(i + 1)].join(' ');
        const f = parsedWith(mutated, type);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === base, mutated).toBe(false);
      }
    }, 120_000);
  }
});

describe('edh-g-5 readings: the wordings the round opens, and what stays manual', () => {
  it('"costs {3} less to cast if it targets a creature whose controller has eight or more cards in their graveyard" (CR 601.2c, 601.2f, 109.4, 404.1)', () => {
    const spell = (cond: string): string => level(`This spell costs {3} less to cast if it targets a creature whose controller ${cond}.\nGain control of target creature.`, 'Sorcery');
    expect(spell('has eight or more cards in their graveyard')).toBe('full');
    expect(spell('has one or more cards in their graveyard')).toBe('full');
    expect(spell('has eight or fewer cards in their graveyard')).not.toBe('full');
    expect(spell('has eight or more cards in hand')).not.toBe('full');
    expect(spell('has no cards in their graveyard')).not.toBe('full');
    expect(spell('has zero or more cards in their graveyard')).not.toBe('full');
    expect(level('This spell costs {3} less to cast if it targets a creature whose controller has eight or more cards in their graveyard.\nGain control of target creature.', 'Sorcery')).toBe('full');
    // the target's controller, not the caster: "you" is another reading and stays manual
    expect(level('This spell costs {3} less to cast if it targets a creature and you have eight or more cards in your graveyard.\nGain control of target creature.', 'Sorcery')).not.toBe('full');
  });
  it('"if exactly three colors of mana were spent to activate this ability" (CR 602.2b, 106.1): only an activated ability, only "exactly" with a number of two to five', () => {
    const act = (cond: string): string => level(`{3}: ~ gets +1/+1 until end of turn. If ${cond}, put a +1/+1 counter on it instead.`, 'Creature — Angel');
    expect(act('exactly three colors of mana were spent to activate this ability')).toBe('full');
    expect(act('exactly two colors of mana were spent to activate this ability')).toBe('full');
    expect(act('exactly one color of mana was spent to activate this ability')).not.toBe('full');
    expect(act('exactly six colors of mana were spent to activate this ability')).not.toBe('full');
    expect(act('three or more colors of mana were spent to activate this ability')).not.toBe('full');
    expect(act('exactly three colors of mana were spent to cast this spell')).not.toBe('full');
    // a triggered ability was not activated: the lint refuses the quantity there (model/lint-nodes.ts), so the ability stays manual
    expect(level('Whenever ~ attacks, ~ gets +1/+1 until end of turn. If exactly three colors of mana were spent to activate this ability, put a +1/+1 counter on it instead.', 'Creature — Angel')).not.toBe('full');
  });
  it('"the number of Treasure tokens you created this turn" (CR 111.1): one subtype of token, the controller\'s, this turn', () => {
    const act = (q: string): string => level(`{0}: Target opponent creates X Treasure tokens, where X is ${q}.`, 'Artifact');
    expect(act('the number of Treasure tokens you created this turn')).toBe('full');
    expect(act('the number of Food tokens you created this turn')).toBe('full');
    expect(act('the number of Treasure tokens an opponent created this turn')).not.toBe('full');
    expect(act('the number of Treasure tokens you created')).not.toBe('full');
    expect(act('the number of tokens you created this turn')).toBe('full'); // edh-perms-8: unchanged
  });
  it('"create a token that\'s a copy of that permanent, except ..." as an "instead" rider (CR 614.15, 707.2): the copy is of the target, the first instruction is replaced as a whole', () => {
    const fight = 'except the token has "When this token enters, if it\'s a creature, it fights up to one target creature you don\'t control."';
    expect(level(`Create a token that's a copy of target permanent. If {R}{G} was spent to cast this spell, instead create a token that's a copy of that permanent, ${fight}`, 'Sorcery')).toBe('full');
    // a copy of another object is not the instruction it replaces
    expect(level(`Create a token that's a copy of target permanent. If {R}{G} was spent to cast this spell, instead create a token that's a copy of target creature, ${fight}`, 'Sorcery')).not.toBe('full');
    // a rider that takes a different number of tokens or another player's tokens stays manual
    expect(level(`Create a token that's a copy of target permanent. If {R}{G} was spent to cast this spell, instead create two tokens that are copies of that permanent, ${fight}`, 'Sorcery')).not.toBe('full');
  });
  it('"as long as <condition>, its power and toughness are each equal to <quantity>" is a layer 7b static, not a characteristic-defining ability (CR 604.3, 613.4b)', () => {
    const f = parsedWith("As long as ~ isn't attacking, its power and toughness are each equal to the number of Islands you control.", 'Creature — Treefolk');
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"layer":"7b"');
    expect(json).not.toContain('"cda":true');
    expect(level("As long as ~ isn't attacking, its power and toughness are each equal to the number of Islands you control.", 'Creature — Treefolk')).toBe('full');
    expect(level("As long as ~ isn't attacking, its power is equal to the number of Islands you control.", 'Creature — Treefolk')).not.toBe('full');
    expect(level("As long as ~ isn't attacking, its power and toughness are each equal to the number of Islands you control and it has flying.", 'Creature — Treefolk')).not.toBe('full');
  });
});
