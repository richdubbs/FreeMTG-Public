/**
 * Round edh-e-82 (Commander group E, EDHREC top 30,000, group tokens): the template data of parser/templates/zz-cloud/edh-e-82.json (see the file) and the round's parser,
 * lowering, engine and renderer changes, tested at the end of this file and in edh-e-82-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE82 from '../../../src/parser/templates/zz-cloud/edh-e-82.json';
import review from '../../m5/golden/cards/edh-e-82-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE82 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the only card that prints the wording and is full (rank 20578, held-out half)
  'eff.edhe82.manifest.oneOfThose.otherTopOrBottom': ['Write into Being'],
  'eff.edhe82.wish.reveal.negatedType': ['Fae of Wishes // Granted'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /^[+\u2212-]\d+:/.test(text) || /loyalty counter/.test(text) ? card('Example Sage', 'Legendary Planeswalker — Example', text, { loyalty: '4' }) :
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-82 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-82.json, path order: after edh-d-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-82.json');
    expect(files.indexOf('zz-cloud/edh-e-82.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-d-99.json'));
    expect(files.indexOf('zz-cloud/edh-e-82.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe82.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe82\./);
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

describe('edh-e-82 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/attacks the player/, 'attacks a player'], [/most life/, 'least life'], [/equipped/, 'enchanted'], [/exile all tokens/, 'destroy all tokens'], [/power is equal/, 'toughness is equal'],
    [/its toughness/, 'its power'], [/created with/, 'exiled with'], [/leaves the battlefield/, 'enters'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-82 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-82 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          // (the kind of a counter is any word, CR 122.1: "a blorfty counter" is a counter of that kind, so the word before "counter(s)" is no nonsense word for this guard)
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return;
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

describe.skipIf(index === null)('edh-e-82 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-82 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




describe('edh-e-82 parser, renderer and engine changes (one test each)', () => {
  const trig = (text: string) => parseCard(card('Example Drake', 'Legendary Creature — Dragon', text, { power: '5', toughness: '5' }), OPTS).faces[0]!;
  it('parser/lower/anaphora.ts (CR 701.20e, 608.2c, 205.2a; Amareth): after a look at the one top card, a bare "it" and "that card" are that card, beside the permanent a trigger names ("that permanent")', () => {
    const f = trig('Whenever another permanent you control enters, look at the top card of your library. If it shares a card type with that permanent, you may reveal that card and put it into your hand.');
    expect(fullyAutomated(f)).toBe(true);
    const j = JSON.stringify(f.abilities);
    expect(j).toContain('"sharesWith":{"with":{"ref":"event","role":"subject"},"quality":"cardType"}');
    expect(j).toContain('"object":{"ref":"bound","name":"seen"}');
    // negative: a look at several cards leaves "it" with more than one antecedent
    expect(fullyAutomated(trig('Whenever another permanent you control enters, look at the top two cards of your library. If it shares a card type with that permanent, you may reveal that card and put it into your hand.'))).toBe(false);
  });
  it('parser/lower/anaphora.ts (CR 608.2c; Paroxysm): after a reveal (not a look) "it" is never the revealed card: Paroxysm\'s own template (edh-h-13) reads "it gets +3/+3" as the enchanted creature', () => {
    const f = parseCard(card('Example Aura', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, that player reveals the top card of their library. If that card is a land card, destroy that creature. Otherwise, it gets +3/+3 until end of turn."), OPTS).faces[0]!;
    expect(fullyAutomated(f)).toBe(true);
    const pump = JSON.stringify(f.abilities);
    expect(pump).toContain('"else":[{"op":"effect","duration":{"d":"endOfTurn"},"effects":[{"s":"continuous","affects":{"ref":"attachedTo"}');
    expect(pump).not.toContain('"affects":{"ref":"bound","name":"revealed"}');
  });
  it('parser/lower/anaphora.ts (CR 608.2c; review finding): the looked-at-card rule needs a trigger event that "that permanent" names; a dying creature ("it had greater power than that card") stays not automated', () => {
    expect(fullyAutomated(trig('Whenever a creature you control dies, look at the top card of your library. If it had greater power than that card, draw a card.'))).toBe(false);
  });
  it('parser/holes/edhe82.ts (CR 400.11b, 205.2a; Fae of Wishes // Granted): NegCardDesc takes only a description that negates card types; "an artifact card" and "a card" stay with the r3-mech wish templates', () => {
    const wish = (d: string) => parseCard(card('Example Wish', 'Sorcery', `You may reveal ${d} you own from outside the game and put it into your hand.`), OPTS).faces[0]!;
    const used = (d: string) => JSON.stringify(wish(d).abilities);
    expect(fullyAutomated(wish('a noncreature card'))).toBe(true);
    expect(used('a noncreature card')).toContain('"notTypes":["Creature"]');
    expect(fullyAutomated(wish('an artifact card'))).toBe(true);
    expect(fullyAutomated(wish('a card'))).toBe(true);
    expect(used('a card')).not.toContain('"filter"');
  });
  it('render/fold-edhe82.ts (CR 701.40a, 401.4; Write into Being): only "manifest one of those cards, then put the other on the top or bottom of your library" after a look; the bottom-only wording is not read', () => {
    const f = parseCard(card('Example Sage', 'Sorcery', 'Look at the top two cards of your library. Manifest one of those cards, then put the other on the top or bottom of your library.'), OPTS).faces[0]!;
    expect(fullyAutomated(f)).toBe(true);
    const g = parseCard(card('Example Sage', 'Sorcery', 'Look at the top two cards of your library. Manifest one of those cards, then put the other on the bottom of your library.'), OPTS).faces[0]!;
    expect(fullyAutomated(g)).toBe(false);
  });
});
