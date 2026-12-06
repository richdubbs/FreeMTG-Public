/**
 * Round edh-j-386 (code edhj386): the template data of parser/templates/zz-cloud/edh-j-386.json and the round's engine and renderer changes (the group hole, the permission wording, the condition), tested at the end of this file and in
 * edh-j-386-scenarios.test.ts. Guards G9 (examples, counter-examples, near misses), G2 (nonsense words), G3 (consumes) and design 6.10 (synthetic wordings). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ386 from '../../../src/parser/templates/zz-cloud/edh-j-386.json';
import review from '../../m5/golden/cards/edh-j-386-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ386 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhj386.payAnyEnergy.shuffleExileThatMany.playOneFree': ['Vault 112: Sadistic Simulation'],
  'eff.edhj386.mayCast.obj.byPayingMana.inAddition.exileInstead.pumpByManaValue': ['Ogre Battlecaster'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its abilities: an instruction on an instant, anything else on an artifact creature. */
const parsedWith = (t: Template, text: string) => parseCard(t.kind === 'effect' ? (text.includes(':') ? card('Example Totem', 'Artifact Creature — Golem', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text)) : card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

describe('edh-j-386 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-386.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-386.json');
    expect(files.indexOf('zz-cloud/edh-j-386.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-j-386.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj386.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhj386\./);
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

describe('edh-j-386 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\btwo or more\b/, 'three or more'], [/\bat least two\b/, 'at least three'], [/\battacking creature\b/, 'tapped creature'], [/\bblocking creature\b/, 'untapped creature'],
    [/\blast chosen\b/, 'chosen'], [/\bdefending player\b/, 'you'], [/\byour last turn\b/, 'your next turn'], [/\bits owner\b/, 'its controller'], [/\bdifferent players\b/, 'the same player'],
    [/\battack,/, 'block,'], [/\bcombat damage\b/, 'damage'], [/\bpower 3\b/, 'power 2'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-386 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-386 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        let reminder = false; // CR 207.2: reminder text (in parentheses) has no rules meaning; its words are not tested
        words.forEach((w, i) => {
          const inReminder = reminder || w.startsWith('(') || w.startsWith('\n(');
          if (w.includes(')')) reminder = false;
          else if (w.startsWith('(') || w.includes('\n(')) reminder = true;
          if (inReminder) return;
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000); // like the other rounds' G2 guards: one parse per word of each example
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-386 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-386 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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





describe('edh-j-386 engine, parser and renderer changes (one test each)', () => {
  const parse = (text: string, type = 'Creature — Ogre', t: 'trigger' | 'plain' = 'plain') => parseCard(card('Example Plan', type, t === 'trigger' ? `Whenever this creature attacks, ${text}` : text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  const OGRE = 'you may cast target instant or sorcery card from your graveyard by paying {R}{R} in addition to its other costs. If that spell would be put into a graveyard, exile it instead. When you cast that spell, this creature gets +X/+0 until end of turn, where X is that spell\'s mana value.';
  it('cast.addCost (CR 601.2f, 118.8; types/ability.ts, actions/cast.ts): the extra mana is part of the cast, rendered "by paying ... in addition to its other costs"; "rather than" and a life payment are other readings', () => {
    expect(fullyAutomated(parse(OGRE, 'Creature — Ogre', 'trigger'))).toBe(true);
    expect(JSON.stringify(parse(OGRE, 'Creature — Ogre', 'trigger').abilities)).toContain('"addCost"');
    expect(fullyAutomated(parse(OGRE.replace('in addition to its other costs', 'rather than paying its mana cost'), 'Creature — Ogre', 'trigger'))).toBe(false);
    expect(fullyAutomated(parse(OGRE.replace('{R}{R}', '2 life'), 'Creature — Ogre', 'trigger'))).toBe(false);
  });
  it('the rider and the pump are read only in the three-sentence run: without the exile rider, or with another quantity, the card stays partial', () => {
    expect(fullyAutomated(parse(OGRE.replace(' If that spell would be put into a graveyard, exile it instead.', ''), 'Creature — Ogre', 'trigger'))).toBe(false);
    expect(fullyAutomated(parse(OGRE.replace("that spell's mana value", 'the number of cards in your graveyard'), 'Creature — Ogre', 'trigger'))).toBe(false);
  });
  it('the pay-any-energy run (CR 107.14, 118.12): the whole of its three sentences, with the energy symbol; a mana symbol or a missing last sentence is not read', () => {
    const VAULT = 'Pay any amount of {E}. If you paid one or more {E} this way, shuffle your library, then exile that many cards from the top. You may play one of those cards without paying its mana cost.';
    expect(fullyAutomated(parse(VAULT, 'Sorcery'))).toBe(true);
    expect(fullyAutomated(parse(VAULT.replaceAll('{E}', '{R}'), 'Sorcery'))).toBe(false);
    expect(fullyAutomated(parse(VAULT.replace(' You may play one of those cards without paying its mana cost.', ''), 'Sorcery'))).toBe(false);
  });
});
