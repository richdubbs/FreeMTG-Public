/**
 * Commander effort (group E), round edh-e-111: the template data of parser/templates/zz-cloud/edh-e-111.json (the readings listed in the file) with guards G9 and G2
 * (design 6.8); behavior in edh-e-111-scenarios.test.ts. Narrow wordings (design 6.9 deviation): each printed by one card of the tuning half outside the EDHREC top 30,000. CR cites are from the Comprehensive Rules text of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE111 from '../../../src/parser/templates/zz-cloud/edh-e-111.json';
import reviewE111 from '../../m5/golden/cards/edh-e-111-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE111 as Template[];
const review = reviewE111 as { card: string; verified: string; expect?: string }[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on one card (of the tuning half, outside the EDHREC top
 * 30,000) only, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe111.sacrificeSelf.unlessPay.perCounter': ['Phantasmal Sphere'],
  'eff.edhe111.player.loses.andPutsHandCardOnTop': ['Prying Questions'],
  'eff.edhe111.gains.andLoses.keyword': ['Canopy Dragon'],
  'eff.edhe111.loses.forestwalk': ['Scarwood Hag'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a triggered or activated line on an artifact or a creature, else a sorcery. */
const parsedWith = (t: Template, text: string) =>
  parseCard(t.kind === 'static' ? card('Example Plan', 'Enchantment', text) : /^\{/.test(text) ? card('Example Plan', 'Artifact', text) : /^(When|At the|Whenever)/.test(text) ? card('Example Plan', 'Creature — Pirate', text, { power: '3', toughness: '3' } as Partial<OracleCard>) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-111 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-111.json, path order: after edh-e-11, before edh-e-12) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-111.json');
    expect(files.indexOf('zz-cloud/edh-e-111.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-12.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are *.edhe111.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rid|rst)\.edhe111\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the cards that print the wording', () => {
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

describe('edh-e-111 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bmay get\b/, 'get'], [/\btwo rad\b/, 'three rad'], [/\bDuring your turn\b/, 'During their turn'], [/\btoughness rather than its power\b/, 'power rather than its toughness'],
    [/\bpays \{X\}\b/, 'pays {1}'], [/\bcounters on that creature\b/, 'cards in your hand'], [/\bplaneswalkers you control\b/, 'planeswalkers'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-111 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-111 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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
    });
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-111 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-111 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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


/** One synthetic line as the only ability of a creature (a trigger or an activation), or of a sorcery. */
const lineOf = (text: string) => parseCard(/^(At the|When|Whenever|\{)/.test(text) ? card('Example Plan', 'Creature — Pirate', text, { power: '2', toughness: '2' } as Partial<OracleCard>) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const same = (a: string, b: string): boolean => jsonKey(lineOf(a).abilities) === jsonKey(lineOf(b).abilities);

describe('edh-e-111 parser, lowering and renderer changes (one test each, with the negative case)', () => {
  it('render/steps-flow.ts (pay): a payment of yours after "then" is said "..., then sacrifice ~ unless you pay {1}" (CR 118.12a, 608.2c); a payment that is not the else of one instruction is still refused', () => {
    const f = lineOf('At the beginning of your upkeep, put a +1/+1 counter on ~, then sacrifice ~ unless you pay {2}.');
    expect(fullyAutomated(f)).toBe(true);
    expect(f.gate.every((g) => g.ok)).toBe(true);
    expect(fullyAutomated(lineOf('At the beginning of your upkeep, put a +1/+1 counter on ~, then sacrifice ~ if you pay {2}.'))).toBe(false);
  });
  it('lower/anaphora.ts (inOwnCondOf, CR 608.2c, 201.5): "it" in the unless-condition of ~\'s own sacrifice or damage is ~; it stays manual when the instruction is about another object', () => {
    for (const t of ['At the beginning of your end step, sacrifice ~ unless it attacked this turn.', 'At the beginning of your end step, ~ deals 3 damage to you unless it attacked this turn.']) {
      const f = lineOf(t);
      expect(fullyAutomated(f), t).toBe(true);
      expect(JSON.stringify(f.abilities)).not.toContain('$anaphor');
    }
    // another object to name: "it" is the target, never ~ (the condition is about the creature destroyed)
    expect(JSON.stringify(lineOf('At the beginning of your end step, destroy target creature unless it attacked this turn.').abilities)).not.toContain('"attacker":{"self":true}');
  });
  it('parser/holes/cond.ts and render/cond.ts (CR 302.6, 400.7): "it came under your control this turn" is the negation of the filter "controlled since the beginning of the turn"; it rounds trip in the render gate', () => {
    const f = lineOf('At the beginning of your end step, ~ deals 3 damage to you unless it came under your control this turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(f.gate.every((g) => g.ok)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('controlledSinceTurnStart');
    expect(fullyAutomated(lineOf('At the beginning of your end step, ~ deals 3 damage to you unless it came under an opponent\'s control this turn.'))).toBe(false);
  });
  it('render/mods.ts (CR 613.1f): a loss of one keyword and a gift of abilities are said in either order; the same JSON', () => {
    expect(same('{1}: ~ gains flying and loses trample until end of turn.', '{1}: ~ loses trample and gains flying until end of turn.')).toBe(true);
    expect(fullyAutomated(lineOf('{1}: ~ gains flying and loses trample until end of turn.'))).toBe(true);
    expect(same('{1}: ~ gains flying and loses trample until end of turn.', '{1}: ~ gains trample and loses flying until end of turn.')).toBe(false);
  });
  it('render/mods.ts (CR 205.1a, 608.2d): "Choose a creature type. Each creature you control becomes that type until end of turn." is the unfolded reading of the chosen type; with no choice before it there is no "that type"', () => {
    expect(fullyAutomated(lineOf('{2}, {T}: Choose a creature type. Each creature you control becomes that type until end of turn.'))).toBe(true);
    // (the lint of the whole card: a link no understood ability produces reads nothing, CR 607.1)
    const level = (text: string) => compileCard({ name: 'Example Plan', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Wizard', oracle_text: text, colors: [], keywords: [], power: '1', toughness: '1' } as OracleCard).automation.level;
    expect(level('{2}, {T}: Choose a creature type. Each creature you control becomes that type until end of turn.')).toBe('full');
    expect(level('{2}, {T}: Each creature you control becomes that type until end of turn.')).not.toBe('full');
  });
  it('render/fold-edhe111.ts (CR 119.3, 401.4): "loses N life and puts a card from their hand on top of their library" folds for one player (a target or a player an event names), never for a group', () => {
    expect(fullyAutomated(lineOf('Target player loses 1 life and puts a card from their hand on top of their library.'))).toBe(true);
    expect(fullyAutomated(lineOf('Each opponent loses 1 life and puts a card from their hand on top of their library.'))).toBe(false);
  });
});
