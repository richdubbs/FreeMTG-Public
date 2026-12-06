/**
 * Commander group F, round edh-f-1: the template data of parser/templates/zz-cloud/edh-f-1.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-f-1-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF1 from '../../../src/parser/templates/zz-cloud/edh-f-1.json';
import review from '../../m5/golden/cards/edh-f-1-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF1 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rid.edhf1.instead.pump.if': ['Festering Newt'],
  'eff.edhf1.dur.group.cantPhaseIn': ['Teferi, Timeless Voyager'],
  'rep.edhf1.enters.insteadSacrifice.thenPut': ['Sheltered Valley'],
  'ch.edhf1.put.attachedToIt': ['Evershrike'],
  'eff.edhf1.put.choose.exile.yourHand': ['Kianne, Dean of Substance // Imbraham, Dean of Theory'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-f-1 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-1.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-1.json');
    expect(files.indexOf('zz-cloud/edh-f-1.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-1.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf1.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhf1\./);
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

describe('edh-f-1 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-1 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-1 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b)
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-f-1: the parser, lowering and renderer changes (one test each)', () => {
  it('parser/holes/edhf1.ts (CR 201.2, 608.2c): "two or more of those cards have the same name" is the most cards of the named group sharing one name, at least N; N is two or more; with no group named before, the sentence is manual', () => {
    const ok = compiled('Creature — Beast', 'Whenever ~ attacks, exile the top three cards of your library. If two or more of those cards have the same name, draw a card.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"cond":"compare","left":{"q":"mostSharingName","among":{"ref":"bound","name":"them"}},"op":">=","right":2}');
    expect(fullyAutomated(compiled('Creature — Beast', 'Whenever ~ attacks, exile the top three cards of your library. If one or more of those cards have the same name, draw a card.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Beast', 'Whenever ~ attacks, if two or more of those cards have the same name, draw a card.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Beast', 'Whenever ~ attacks, exile the top three cards of your library. If two or more of those cards have the same mana value, draw a card.'))).toBe(false);
  });
  it('parser/holes/filter.ts#notSharesCreatureType (CR 205.3i, 305.6): "that doesn\'t share a land type with a land you control" is the negation of sharing a land type with any land of the set; "with each land" is not read', () => {
    const ok = compiled('Creature — Human', 'Whenever ~ attacks, you may search your library for a basic land card that doesn\'t share a land type with a land you control, put that card onto the battlefield, then shuffle.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"not":{"sharesWith":{"with":{"ref":"each","filter":{"types":["Land"],"controller":"you"}},"quality":"landType"}}');
    expect(fullyAutomated(compiled('Creature — Human', 'Whenever ~ attacks, you may search your library for a basic land card that doesn\'t share a land type with each land you control, put that card onto the battlefield, then shuffle.'))).toBe(false);
    // the creature type reading is unchanged
    expect(JSON.stringify(compiled('Creature — Human', 'Whenever ~ attacks, you may search your library for a creature card that doesn\'t share a creature type with a creature you control, put that card onto the battlefield, then shuffle.').abilities)).toContain('"quality":"creatureType"');
  });
  it('lower/mentions.ts (CR 701.23a, 701.20a, 608.2c): the one card a search found and revealed is the card "revealed this way"; a search that reveals nothing names no such card (manual)', () => {
    const ok = compiled('Creature — Cat', 'When ~ enters, search your library for an Equipment card and reveal it. If you reveal a creature card this way, put it onto the battlefield. Otherwise, put that card into your hand. Then shuffle.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"cond":"matches","object":{"ref":"bound","name":"search"},"filter":{"types":["Creature"],"isCard":true}}');
    expect(fullyAutomated(compiled('Creature — Cat', 'When ~ enters, search your library for an Equipment card. If you reveal a creature card this way, put it onto the battlefield. Otherwise, put that card into your hand. Then shuffle.'))).toBe(false);
  });
  it('lower/anaphora.ts (CR 303.4d, 301.5c): the card a move puts onto the battlefield is never what it enters attached to; lower/self-moved.ts (CR 400.7): ~ that returned to the battlefield is followed by a later move of ~ and by "attached to it"', () => {
    const ok = compiled('Creature — Spirit', '{2}: Return ~ from your graveyard to the battlefield. You may put an Aura card from your hand onto the battlefield attached to it. If you don\'t, exile ~.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"move","what":{"ref":"self"},"to":{"zone":"battlefield","controller":{"ref":"you"}},"as":"selfMoved"}');
    expect(json).toContain('"attachedTo":{"ref":"bound","name":"selfMoved"}');
    expect(json).toContain('{"op":"move","what":{"ref":"bound","name":"selfMoved"},"to":{"zone":"exile"}}');
    // with no object named before, "attached to it" has no antecedent (the card being put is none): manual
    expect(fullyAutomated(compiled('Creature — Spirit', '{2}: You may put an Aura card from your hand onto the battlefield attached to it.'))).toBe(false);
  });
  it('render/steps-zones.ts#phaseOutClause (CR 702.26b): a described group that phased out is "they" in the next sentence; one target stays "it"', () => {
    expect(fullyAutomated(compiled('Creature — Wizard', '{3}: Each artifact target player controls phases out. Until your next turn, they can\'t phase in.'))).toBe(true);
    expect(fullyAutomated(compiled('Creature — Wizard', '{3}: Target artifact phases out. It can\'t phase in until your next turn.'))).toBe(true);
    // "they" with no group named before stays manual
    expect(fullyAutomated(compiled('Creature — Wizard', '{3}: Until your next turn, they can\'t phase in.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-f-1 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-1 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
