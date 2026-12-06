/**
 * Commander group F, round edh-h-35: the template data of parser/templates/zz-cloud/edh-h-35.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-h-35-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { compileCard } from '../../../src/index';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH35 from '../../../src/parser/templates/zz-cloud/edh-h-35.json';
import review from '../../m5/golden/cards/edh-h-35-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH35 as Template[];
const MECH_COUNT = 1;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh35.preventNext.targetAndOthersSharingColor': ['Wojek Apothecary'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-35 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-35.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-35.json');
    expect(files.indexOf('zz-cloud/edh-h-35.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-35.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh35.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh35\./);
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

describe('edh-h-35 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-35 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-35 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-35 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-35 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-35 filter castThisTurnBy: "target creature you cast this turn" (parser/holes/filter.ts, rules/filter.ts, render/np.ts; CR 601.2a, 400.7d)', () => {
  const t = 'Target creature you cast this turn gets +1/+1 until end of turn.';
  it('is a field of the target filter (capability filter:castThisTurnBy)', () => {
    expect(ENGINE_CAPABILITIES.has('filter:castThisTurnBy')).toBe(true);
    expect(fullyAutomated(face('Instant', t))).toBe(true);
    expect(json('Instant', t)).toContain('"filter":{"types":["Creature"],"castThisTurnBy":"you"}');
  });
  it('near misses stay manual or differ: "an opponent cast this turn", "you cast last turn", "you played this turn" (a static ability does not read the field: test/m5/statics/review-fixes.test.ts)', () => {
    for (const x of ['Target creature an opponent cast this turn gets +1/+1 until end of turn.', 'Target creature you cast last turn gets +1/+1 until end of turn.', 'Target creature you played this turn gets +1/+1 until end of turn.']) {
      expect(fullyAutomated(face('Instant', x)), x).toBe(false);
    }
  });
  it('the cost-change wordings that end in "you cast this turn" keep their JSON (no castThisTurnBy)', () => {
    const j = json('Instant', 'The next spell you cast this turn costs {1} less to cast.');
    expect(j).not.toContain('castThisTurnBy');
  });
});

describe('edh-h-35 "of the last chosen color" (parser/holes/filter.ts, render/np.ts, family last-chosen-color; CR 607.2d)', () => {
  const lead = 'Enchant creature\nAs ~ enters, choose a color.\n';
  it('reads as the linked chosen color: the JSON of "of the chosen color"', () => {
    const a = `${lead}Prevent all damage that would be dealt to enchanted creature by sources of the last chosen color.`;
    const b = `${lead}Prevent all damage that would be dealt to enchanted creature by sources of the chosen color.`;
    expect(fullyAutomated(face('Enchantment — Aura', a))).toBe(true);
    const strip = (j: string): string => j.replace(/"text":"(?:[^"\\\\]|\\\\.)*",?/g, '');
    expect(strip(json('Enchantment — Aura', a))).toBe(strip(json('Enchantment — Aura', b)));
    expect(json('Enchantment — Aura', a)).toContain('"chosen":{"link":"color","quality":"color"}');
  });
  it('fails closed with no choice of a color on the card', () => {
    expect(fullyAutomated(face('Enchantment — Aura', 'Enchant creature\nPrevent all damage that would be dealt to enchanted creature by sources of the last chosen color.'))).toBe(false);
  });
});

describe('edh-h-35 mana ability: "If this ability has been activated four or more times this turn, sacrifice ~ at the beginning of the next end step." (parser/lower/ability.ts, model/cap-walk.ts, model/lint-nodes.ts; CR 605.3b, 602.2)', () => {
  it('is automated beside "Add {W}"', () => {
    const t = '{1}: Add {W}. If this ability has been activated four or more times this turn, sacrifice ~ at the beginning of the next end step.';
    expect(fullyAutomated(face('Creature — Cleric', t))).toBe(true);
    expect(json('Creature — Cleric', t)).toContain('"cond":{"cond":"compare","left":{"q":"activatedThisTurn"},"op":">=","right":4}');
  });
  it('fails closed: another sacrifice in a mana ability under the same condition (at once, of another permanent), and another condition', () => {
    for (const t of ['{1}: Add {W}. If this ability has been activated four or more times this turn, sacrifice ~.',
      '{1}: Add {W}. If this ability has been activated four or more times this turn, sacrifice a creature at the beginning of the next end step.',
      '{1}: Add {W}. If you control four or more creatures, sacrifice ~ at the beginning of the next end step.']) {
      expect(fullyAutomated(face('Creature — Cleric', t)), t).toBe(false);
    }
  });
});

describe('edh-h-35 template eff.edhh35.preventNext.targetAndOthersSharingColor (effects/handlers/lasting.ts#eachShields, render/stat.ts; CR 615.7, 611.2c)', () => {
  it('builds one `each` shield whose recipient is the set of the target and the other creatures that share a color with it', () => {
    const j = json('Creature — Cleric', '{T}: Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn.');
    expect(j).toContain('"shield":{"uses":"all","each":true}');
    expect(j).toContain('"ref":"union"');
    expect(j).toContain('"sharesWith":{"with":{"ref":"target","id":"t0"},"quality":"color"},"not":{"is":{"ref":"target","id":"t0"}}');
  });
  it('fails closed: other sets (several targets, a shared creature type, only your creatures that share a color) and "all damage"', () => {
    for (const t of ['{T}: Prevent the next 1 damage that would be dealt to two target creatures this turn.',
      '{T}: Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a creature type with it this turn.',
      '{T}: Prevent the next 1 damage that would be dealt to target creature and each other creature you control that shares a color with it this turn.']) {
      expect(fullyAutomated(face('Creature — Cleric', t)), t).toBe(false);
    }
  });
  it('the single-target wording keeps its own template', () => {
    const f = face('Creature — Cleric', '{T}: Prevent the next 1 damage that would be dealt to target creature this turn.');
    expect(f.templatesUsed).toContain('eff.prevent.next.obj');
  });
});

describe('edh-h-35 review: castThisTurnBy judges a permanent on the battlefield, so a spell target or an instant or sorcery with it stays manual (model/cap-walk.ts)', () => {
  const level = (type: string, text: string): string => compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [] } as never).automation.level;
  it('"spell you cast this turn" targets and non-permanent types are not played as automated (the capability they need is registered by nothing)', () => {
    for (const t of ['Counter target spell you cast this turn.', "Target creature spell you cast this turn can't be countered.", 'Copy target instant or sorcery spell you cast this turn.']) {
      expect(level('Instant', t), t).not.toBe('full');
    }
    expect(level('Instant', 'Target artifact you cast this turn gets +1/+1 until end of turn.')).toBe('full');
  });
});
