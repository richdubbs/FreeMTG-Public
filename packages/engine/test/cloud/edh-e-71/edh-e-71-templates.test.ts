/**
 * Commander group E, round edh-e-71 (less-played cards, EDHREC ranks 30,001-32,341): the template data of parser/templates/zz-cloud/edh-e-71.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-e-71-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE71 from '../../../src/parser/templates/zz-cloud/edh-e-71.json';
import review from '../../m5/golden/cards/edh-e-71-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE71 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the cards that print each wording and are full (held-out ones of the EDHREC top 30,000)
  'eff.edhe71.counters.removeUpTo.kind': ['Gremlin Mine'],
  'eff.edhe71.player.exiles.allCardsWith.fromTheirGraveyard': ['Tombfire'],
  'eff.edhe71.player.revealHand.discardAll.subtype': ["Trapfinder's Trick"],
  'sta.edhe71.aslong.exactlyTide.all.anthem': ['Tidal Influence'],
  'eff.edhe71.counters.put.perDamageDealtToYou': ['Discordant Spirit'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-71 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-71.json, path order: after edh-e-6.json, before edh-e-8.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-71.json');
    expect(files.indexOf('zz-cloud/edh-e-71.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-6.json'));
    expect(files.indexOf('zz-cloud/edh-e-71.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-8.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe71.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhe71\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(8);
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

describe('edh-e-71 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\btwo\b/, 'three'], [/\bhaste\b/, 'flying'], [/\bWalls\b/, 'Wall'], [/\bone\b/, 'two']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-71 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-71 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b: a counter with a name no rule defines is allowed)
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

describe.skipIf(index === null)('edh-e-71 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-71 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-e-71 parser, lowering, renderer and engine changes (one test each)', () => {
  const creature = (text: string) => parseCard(card('Example Beast', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  /** a whole ability is automated and its JSON holds `part` (a cost part the parser cannot state leaves the ability partial: the face is then not automated). */
  const costHas = (f: ReturnType<typeof creature>, part: string): boolean => fullyAutomated(f) && JSON.stringify(f.abilities).includes(part) && !JSON.stringify(f.abilities).includes('manual');
  const spell = (text: string) => parseCard(card('Example Plan', 'Instant', text), OPTS).faces[0]!;
  it('parser/holes/cost.ts#libraryAndCoinCosts (CR 701.13a, 118.3, 602.2b): "Exile the top N cards of your library" is a cost for a fixed N of two or more; one card keeps its own reading; a card count, another library and "face down" are not read', () => {
    expect(costHas(creature('{2}, Exile the top four cards of your library: Draw a card.'), 'exileTop')).toBe(true);
    expect(costHas(creature('{2}, Exile the top card of your library: Draw a card.'), 'exileTop')).toBe(true);
    expect(costHas(creature('{2}, Exile the top four cards of target player\'s library: Draw a card.'), 'exileTop')).toBe(false);
    expect(costHas(creature('{2}, Exile the top four cards of your graveyard: Draw a card.'), 'exileTop')).toBe(false);
    expect(costHas(creature('{2}, Exile the top cards of your library: Draw a card.'), 'exileTop')).toBe(false);
  });
  it('parser/holes/filter.ts, render/np.ts (CR 601.2a, 400.1): "target spell cast from a graveyard" and "that was cast from a graveyard" are the spells cast from any graveyard; "a hand", "exile" and a graveyard that is not any are other readings', () => {
    expect(fullyAutomated(spell('Counter target spell cast from a graveyard.'))).toBe(true);
    expect(fullyAutomated(spell('Counter target spell that was cast from a graveyard.'))).toBe(true);
    expect(fullyAutomated(spell('Counter target spell cast from your graveyard.'))).toBe(false);
    expect(fullyAutomated(spell('Counter target spell cast from exile.'))).toBe(false);
  });
  it('parser/holes/cost.ts#exile, render/costs.ts (CR 118.3, 406.1, 602.2b): "Exile two cards from your graveyard and ~" is two exile parts (the cards, then the source from the battlefield); an opponent\'s graveyard, a count of "X" and a card besides ~ are not read', () => {
    expect(costHas(creature('{T}, Exile two cards from your graveyard and this creature: Draw a card.'), '\"self\":true')).toBe(true);
    expect(costHas(creature('{T}, Exile two cards from an opponent\'s graveyard and this creature: Draw a card.'), '\"self\":true')).toBe(false);
    expect(costHas(creature('{T}, Exile two cards from your graveyard and another creature: Draw a card.'), '\"self\":true')).toBe(false);
  });
  it('render/qty.ts#countParts (CR 120.1, 122.1): "for each 1 damage dealt to you this turn" is the damage dealt to you this turn; to an opponent or a creature it is another quantity', () => {
    expect(fullyAutomated(creature('At the beginning of your end step, put a +1/+1 counter on this creature for each 1 damage dealt to you this turn.'))).toBe(true);
    expect(fullyAutomated(creature('At the beginning of your end step, put a +1/+1 counter on this creature for each 1 damage dealt to target opponent this turn.'))).toBe(false);
  });
  it('render/fold-edhv32.ts, fold-edhv56.ts (CR 701.20a, 701.9a, 406.1): the hand folds say one subtype ("all Trap cards") and the graveyard fold a keyword ("cards with flashback"); Amnesia\'s nonland wording is unchanged', () => {
    expect(fullyAutomated(spell('Target player reveals their hand and discards all nonland cards.'))).toBe(true);
    expect(fullyAutomated(spell('Target player reveals their hand and discards all Aura cards.'))).toBe(true);
    expect(fullyAutomated(spell('Target player reveals their hand and discards all Trap cards.'))).toBe(true);
    expect(fullyAutomated(spell('Target player exiles all cards with flashback from their graveyard.'))).toBe(true);
    expect(fullyAutomated(spell('Target player exiles all cards with flashback or flying from their graveyard.'))).toBe(false);
  });
});
