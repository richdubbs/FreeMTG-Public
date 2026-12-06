/**
 * Template checks for parser/templates/zz-cloud/nau-1.json:
 * - `eff.nau1.copy.spell.sizedSubtypeCreature`: copying a cast permanent spell with a layer-4 exception that adds the Creature card type and creature subtypes
 *   alongside a layer-7b base power and toughness (CR 707.9b, 707.10, 707.10f, 205.1b, 205.3m, 613.4b), rendered by render/copy-except.ts#spellCopyExceptText.
 * - `eff.nau1.durFirst.basePT.gains.isSubtype`: duration-first continuous effect setting base power and toughness, granting abilities, and setting creature
 *   subtype(s) (CR 205.1a, 205.3m, 613.1d, 613.1f, 613.4b, 611.2a), rendered by render/mods.ts.
 *
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2).
 * Examples are synthetic wordings (design 6.10), checked against the local index when present. Played behavior is in nau-1-scenarios.test.ts.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import round from '../../../src/parser/templates/zz-cloud/nau-1.json';
import review from '../../m5/golden/cards/nau-1-review.json';
import edhb12Review from '../../m5/golden/cards/edh-b-12-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = round as Template[];
const MECH_COUNT = 2;
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });

const defaultTypeFor = (text: string) => (/^(?:\{|When\b|Whenever\b|At the\b)/i.test(text) ? 'Creature — Whale' : 'Sorcery');
const parse = (text: string, type = defaultTypeFor(text), pt: { power?: string; toughness?: string } = type.includes('Creature') ? { power: '3', toughness: '3' } : {}) =>
  parseCard(card('Example Leviathan', type, text, pt), OPTS).faces[0]!;
type GoldenEntry = { card: string; verified: string; expect?: string };
const golden = review as GoldenEntry[];
const allGolden = [...golden, ...(edhb12Review as GoldenEntry[])];
const evidenceIn = (list: GoldenEntry[], id: string): string[] =>
  list.filter((g) => g.verified.includes(`(${id}`) || g.verified.includes(` ${id}`) || g.verified.includes(`${id},`)).map((g) => g.card);

describe('nau-1 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/nau-1.json, after look3.json, before p2-attack-block-1.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/nau-1.json');
    expect(files.indexOf('zz-cloud/nau-1.json')).toBeGreaterThan(files.indexOf('zz-cloud/look3.json'));
    expect(files.indexOf('zz-cloud/nau-1.json')).toBeLessThan(files.indexOf('zz-cloud/p2-attack-block-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });

  it('design 6.9: every template cites verified rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are eff.nau1.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^eff\.nau1\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });

  it('design 6.9 narrow-wording deviation: stable single-card templates are pinned full in golden review files', () => {
    expect(MECH.filter((x) => x.status === 'stable').map((t) => t.id)).toEqual([
      'eff.nau1.copy.spell.sizedSubtypeCreature',
      'eff.nau1.durFirst.basePT.gains.isSubtype',
    ]);
    expect(evidenceIn(golden, 'eff.nau1.copy.spell.sizedSubtypeCreature')).toEqual(['Salinae, the Ocean Mother']);
    expect(evidenceIn(allGolden, 'eff.nau1.durFirst.basePT.gains.isSubtype')).toEqual(['Werewolf Pack Leader']);
    expect(golden.length).toBe(7);
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });

  it('guard G3: every critical word the pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'during', 'same']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });

  it('design 6.10: template examples are synthetic wordings and do not copy any Oracle line in the card index', () => {
    const idx = localIndex();
    if (!idx) return;
    const oracleLines = new Set<string>();
    for (const c of idx.values()) {
      for (const txt of [c.oracle_text, ...(c.card_faces?.map((f) => f.oracle_text) ?? [])]) {
        if (!txt) continue;
        for (const line of txt.split('\n')) oracleLines.add(line.trim().toLowerCase());
      }
    }
    for (const t of MECH) {
      for (const e of t.examples) {
        expect(oracleLines.has(e.text.trim().toLowerCase()), e.text).toBe(false);
      }
    }
  });
});

describe('nau-1 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parse(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parse(e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
      }
      for (const c of t.counterExamples) {
        const f = parse(c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} this turn.`];
  const swaps: [RegExp, string][] = [
    [/\bcreature in addition to its other types\b/, 'creature'],
    [/\bcreature in addition to its other types\b/, 'in addition to its other types'],
    [/\bin addition to its other types\b/, 'in addition to its other creature types'],
    [/\bcopy it\b/, 'exile it'],
    [/\band is (a|an) (\w+)\b/, "and isn't $1 $2"],
    [/\band is (a|an) (\w+)\b/, 'and is $1 $2 in addition to its other types'],
    [/\bgains\b/, 'loses'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('nau-1 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended qualifier or swapped key phrase never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parse(e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parse(m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    });
  }
});

describe('nau-1 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parse(mutated)), mutated).toBe(false);
        });
      }
    });
  }
});

describe('CR 707.9b, 707.10f, 205.1b, 613.4b: layer-4 Creature type + subtype addition vs subtype-only addition', () => {
  it('adds both Creature card type and creature subtype(s) when "creature" is stated, and handles "an 8/8" as well as multi-word subtype runs', () => {
    const withCreature = parse('Whenever you cast an artifact or creature spell, copy it, except the copy is an 8/8 Octopus Kraken creature in addition to its other types.');
    expect(fullyAutomated(withCreature), JSON.stringify(withCreature.diagnostics)).toBe(true);
    const json = JSON.stringify(withCreature.abilities);
    expect(json).toContain('"types":{"add":["Creature"]}');
    expect(json).toContain('"subtypes":{"add":["Octopus","Kraken"]}');
    expect(json).toContain('"layer":"7b","power":8,"toughness":8');

    const subtypeOnly = parse('Whenever you cast a creature spell, copy it, except the copy is a 1/1 Bird in addition to its other types.');
    expect(fullyAutomated(subtypeOnly)).toBe(true);
    expect(JSON.stringify(subtypeOnly.abilities)).not.toContain('"types":{"add":["Creature"]}');
  });
});
