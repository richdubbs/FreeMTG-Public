/**
 * Commander group F, round edh-f-10: the template data of parser/templates/zz-cloud/edh-f-10.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-f-10-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF10 from '../../../src/parser/templates/zz-cloud/edh-f-10.json';
import review from '../../m5/golden/cards/edh-f-10-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF10 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf10.chooseOne.copy.targetsChosen': ['Beamsplitter Mage', 'Exterminator Magmarch'],
  'eff.edhf10.search.libraryAndGraveyard.twoOfEach': ['Journey for the Elixir'],
  'eff.edhf10.search.libraryAndGraveyard.threeOfEach': ["Nissa's Encouragement"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-10 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-10.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-10.json');
    expect(files.indexOf('zz-cloud/edh-f-10.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-10.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf10.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhf10\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the one card that prints the wording', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      if (NARROW[t.id] !== undefined) for (const n of NARROW[t.id]!) expect(cards, t.id).toContain(n);
      else expect(cards.length, t.id).toBeGreaterThanOrEqual(3);
    }
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'during']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-f-10 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t, t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(t, e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
        if (e.expect !== undefined) expect(bare(f.abilities), e.text).toEqual(e.expect);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(t, c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

/** Near-miss mutations of one example (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} if able.`, `${body} until end of turn.`];
  const swaps: [RegExp, string][] = [
    [/\bmore\b/, 'fewer'], [/\badditional\b/, 'other'], [/\bshares\b/, 'lacks'], [/\bor less\b/, 'or greater'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-f-10 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/instead/at random/twice/if able/until end of turn" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    });
  }
});

describe('edh-f-10 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1): "a blorfty counter" is a counter kind, not nonsense
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-f-10 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-10 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|spell|card|Equipment)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});




// ---- the round's parser, renderer and engine changes --------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);

describe('edh-f-10 condition: "you control one or more other creatures that spell could target" (parser/holes/cond.ts, effects/eval.ts#spellCouldTarget; CR 115.1, 603.4)', () => {
  const lead = 'Whenever you cast an instant or sorcery spell that targets only ~, if ';
  it('names the spell of the cast event and the other permanents of the description you control', () => {
    const t = `${lead}you control one or more other creatures that spell could target, draw a card.`;
    expect(fullyAutomated(face('Creature — Wizard', t))).toBe(true);
    expect(json('Creature — Wizard', t)).toContain('"interveningIf":{"cond":"spellCouldTarget","spell":{"ref":"event","role":"spell"},"among":{"ref":"each","filter":{"types":["Creature"],"other":true,"controller":"you"}}}');
  });
  it('"another opponent controls one or more ... that spell could target" limits the group to the opponents who control none of its targets', () => {
    const t = 'Whenever you cast an instant or sorcery spell that targets only a single creature an opponent controls, if another opponent controls one or more creatures that spell could target, draw a card.';
    expect(fullyAutomated(face('Creature — Wizard', t))).toBe(true);
    expect(json('Creature — Wizard', t)).toContain('"among":{"ref":"each","filter":{"types":["Creature"],"controller":"opponent"}},"otherController":true');
  });
  it('near misses stay manual: outside a cast trigger that says "targets only", another verb, "an opponent controls", a singular', () => {
    for (const t of ['Whenever you cast an instant or sorcery spell, if you control one or more other creatures that spell could target, draw a card.',
      'At the beginning of your upkeep, if you control one or more other creatures that spell could target, draw a card.',
      `${lead}you control one or more other creatures that spell targets, draw a card.`,
      `${lead}an opponent controls one or more creatures that spell could target, draw a card.`,
      `${lead}you control another creature that spell could target, draw a card.`,
      `${lead}you control one or more creatures that spell could target, draw a card.`]) {
      expect(fullyAutomated(face('Creature — Wizard', t)), t).toBe(false);
    }
  });
});

describe('edh-f-10 template eff.edhf10.chooseOne.copy.targetsChosen: "those creatures" are the ones the intervening "if" names (parser/lower/ability.ts; CR 608.2c, 707.10c)', () => {
  const lead = 'Whenever you cast an instant or sorcery spell that targets only ~, ';
  const tail = 'choose one of those creatures. Copy that spell. The copy targets the chosen creature.';
  it('the copy step holds the group of the condition', () => {
    const j = json('Creature — Wizard', `${lead}if you control one or more other creatures that spell could target, ${tail}`);
    expect(j).toContain('"retargetOne":{"among":{"ref":"each","filter":{"types":["Creature"],"other":true,"controller":"you"}}}');
    expect(j).not.toContain('ifAmong');
  });
  it('fails closed: no intervening "if", another condition, the wrong noun, or a part of the three sentences missing', () => {
    for (const t of [`${lead}${tail}`, `${lead}if you control another creature, ${tail}`,
      `${lead}if you control one or more other creatures that spell could target, choose one of those permanents. Copy that spell. The copy targets the chosen permanent.`,
      `${lead}if you control one or more other creatures that spell could target, choose one of those creatures. Copy that spell.`,
      `${lead}if you control one or more other creatures that spell could target, choose one of those creatures. Copy that spell. The copy targets the chosen creature. You may choose new targets for the copy.`,
      `${lead}if you control one or more other creatures that spell could target, choose two of those creatures. Copy that spell. The copy targets the chosen creature.`]) {
      const f = face('Creature — Wizard', t);
      expect(fullyAutomated(f), t).toBe(false);
      expect(JSON.stringify(f.abilities).includes('"ifAmong"') && fullyAutomated(f), t).toBe(false);
    }
  });
});

describe('edh-f-10 search: "search your library and graveyard for A and B" / "for A, B, and C" (eff.edhf10.search.libraryAndGraveyard.*, render/steps-cards.ts; CR 701.23a)', () => {
  it('near misses stay manual or differ: "and/or" zones with several descriptions, a count, another player\'s zones', () => {
    const base = json('Sorcery', 'Search your library and graveyard for a basic land card and an Elf card, reveal them, put them into your hand, then shuffle.');
    expect(base).toContain('"alsoZones":["graveyard"]');
    for (const t of ['Search your library and/or graveyard for a basic land card and an Elf card, reveal them, put them into your hand, then shuffle.',
      'Search your library and graveyard for a basic land card and/or an Elf card, reveal them, put them into your hand, then shuffle.',
      'Search your library and graveyard for two basic land cards and an Elf card, reveal them, put them into your hand, then shuffle.',
      "Search target opponent's library and graveyard for a basic land card and an Elf card, reveal them, put them into your hand, then shuffle."]) {
      expect(fullyAutomated(face('Sorcery', t)) && json('Sorcery', t) === base, t).toBe(false);
    }
  });
});

describe('edh-f-10 condition: "you own a card named X in exile, in your hand, in your graveyard, and on the battlefield" (parser/holes/cond.ts, render/cond.ts; CR 108.3, 201.2)', () => {
  const lead = 'At the beginning of your upkeep, you win the game if you own a card named Gleam Adept ';
  it('is four checks of the cards you own, one for each zone', () => {
    const t = `${lead}in exile, in your hand, in your graveyard, and on the battlefield.`;
    expect(fullyAutomated(face('Enchantment', t))).toBe(true);
    expect(json('Enchantment', t).split('"owner":"you"').length - 1).toBe(4);
  });
  it('near misses stay manual: three zones, another order, "control", "an opponent owns"', () => {
    for (const c of ['in exile, in your hand, and in your graveyard', 'in your hand, in exile, in your graveyard, and on the battlefield', 'in exile, in your hand, in your graveyard, or on the battlefield', "in exile, in your hand, in an opponent's graveyard, and on the battlefield"]) {
      expect(fullyAutomated(face('Enchantment', `${lead}${c}.`)), c).toBe(false);
    }
    expect(fullyAutomated(face('Enchantment', 'At the beginning of your upkeep, you win the game if you control a card named Gleam Adept in exile, in your hand, in your graveyard, and on the battlefield.'))).toBe(false);
  });
});
