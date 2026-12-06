/**
 * Commander group E, round edh-e-138: the template data of parser/templates/zz-cloud/edh-e-138.json and the round's parser, lowering and
 * renderer changes (hole readings, anaphora, folds), tested at the end of this file and played in edh-e-138-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON;
 * near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10), checked
 * against the local index when it is present. CR cites cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE138 from '../../../src/parser/templates/zz-cloud/edh-e-138.json';
import review from '../../m5/golden/cards/edh-e-138-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE138 as Template[];
const MECH_COUNT = 7;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe138.shuffle.thenExileTopN': ["Hazoret's Undying Fury"],
  'eff.edhe138.cast.upToN.sorcery.mvOrLess.free.fromAmong': ['Collected Conjuring'],
  'eff.edhe138.shuffle.thenExileTopX.whereX': ['Magus of the Mind'],
  'eff.edhe138.permit.eot.playLandsCastSpells.free.fromAmong': ['Magus of the Mind'],
  'eff.edhe138.shuffle.thenRevealTop': ['Unexpected Results'],
  'eff.edhe138.may.putOntoBattlefield.andReturnSelfToHand': ['Unexpected Results'],
  'sta.edhe138.top.once.cast.sharesTypeWithExiledWith': ['Cemetery Illuminator'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-e-138 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-138.json, path order: after edh-e-13, before edh-e-14) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-138.json');
    expect(files.indexOf('zz-cloud/edh-e-138.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-13.json'));
    expect(files.indexOf('zz-cloud/edh-e-138.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-14.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe138.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe138\./);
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

describe('edh-e-138 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const out = [`${body} unless it is blue.`, `${body} at random.`, `${body} twice.`, `${body} if able.`];
  const swaps: [RegExp, string][] = [[/\bthat much\b/, 'twice that much'], [/\bnext 3\b/, 'next 4'], [/\bunblocked\b/, 'blocked'], [/\bshuffle the rest\b/, 'put the rest']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-138 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/at random/twice/if able" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    }, 120_000);
  }
});

describe('edh-e-138 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-e-138: the renderer, hole and quantity changes (one test each)', () => {
  const compiledText = (type: string, text: string) => compiled(type, text);
  it('render/fold.ts shuffleThenExileTop (CR 701.24a, 406.1; family shuffle-then-exile-top): the count of the top cards is said too ("the top three cards", "the top X cards, where X is ..."); one card still reads as before; the bottom is another reading', () => {
    expect(fullyAutomated(compiledText('Sorcery', 'Shuffle your library, then exile the top three cards.'))).toBe(true);
    expect(fullyAutomated(compiledText('Sorcery', 'Shuffle your library, then exile the top card.'))).toBe(true);
    expect(fullyAutomated(compiledText('Sorcery', 'Shuffle your library, then exile the bottom three cards.'))).toBe(false);
    expect(jsonKey(compiledText('Sorcery', 'Shuffle your library, then exile the top three cards.').abilities)).not.toBe(jsonKey(compiledText('Sorcery', 'Shuffle your library, then exile the top card.').abilities));
  });
  it('render/fold.ts shuffleThenExileTop (CR 701.24a, 701.20a): "Shuffle your library, then reveal the top card." is said in one sentence; two cards or another player\'s library are not the reading', () => {
    expect(fullyAutomated(compiledText('Sorcery', 'Shuffle your library, then reveal the top card.'))).toBe(true);
    expect(fullyAutomated(compiledText('Sorcery', 'Shuffle your library, then reveal the top two cards.'))).toBe(false);
  });
  it("holes/qty.ts historyCounts (CR 601.2i, 608.2h): \"the number of spells cast this turn\" counts every player's casts (no caster), unlike \"the number of spells you've cast this turn\"", () => {
    const all = compiledText('Sorcery', 'Draw cards equal to one plus the number of spells cast this turn.');
    const mine = compiledText('Sorcery', "Draw cards equal to one plus the number of spells you've cast this turn.");
    expect(fullyAutomated(all)).toBe(true);
    expect(fullyAutomated(mine)).toBe(true);
    expect(jsonKey(all.abilities)).not.toBe(jsonKey(mine.abilities));
  });
  it('holes/object.ts rest (CR 608.2c, 406.1; family rest-of-exiled-the-rest): "the exiled cards not cast this way" is the cards a free cast among exiled cards left in exile; with no cast of the chosen cards it stays manual', () => {
    const ok = compiledText('Sorcery', 'Exile the top four cards of your library. You may cast up to two sorcery spells with mana value 3 or less from among them without paying their mana costs. Put the exiled cards not cast this way on the bottom of your library in a random order.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(fullyAutomated(compiledText('Sorcery', 'Exile the top four cards of your library. Put the exiled cards not cast this way on the bottom of your library in a random order.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-138 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-138 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
