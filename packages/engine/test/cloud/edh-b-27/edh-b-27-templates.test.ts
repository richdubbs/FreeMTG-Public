/**
 * Commander group B, round edh-b-27 (2026-11-10): the template data of parser/templates/zz-cloud/edh-b-27.json (see the file) and the round's
 * parser, renderer and engine changes, tested at the end of this file and in edh-b-27-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the 2026-09-25 text.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB27 from '../../../src/parser/templates/zz-cloud/edh-b-27.json';
import review from '../../m5/golden/cards/edh-b-27-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB27 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhb27.self.targetableThroughShroud.byPlayer.eot': ['Autumn Willow'],
  'eff.edhb27.destroyAll.forEachDestroyed.damageController.unlessPay': ['Stench of Evil'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || t.kind === 'ability' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-27 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-27.json, path order: after edh-b-2, before edh-b-3) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-27.json');
    expect(files.indexOf('zz-cloud/edh-b-27.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-2.json'));
    expect(files.indexOf('zz-cloud/edh-b-27.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-3.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb27.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|kw)\.edhb27\./);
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

describe('edh-b-27 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-27 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-27 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-27 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-27 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    const withSlots = MECH;
    const verbatim = withSlots.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});




// ---- the round's parser, renderer and model changes ---------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string, name = 'Test Card') => parseCard(card(name, type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;


describe('edh-b-27: "equal to twice the number of Goblins it devoured" (CR 702.82a, 702.82b, 205.3m; Quantity chosenNumber.subtype)', () => {
  it('the number is the devour record of the source for that creature type', () => {
    const f = face('Creature — Dragon', 'Devour 1\nWhen this creature enters, it deals damage to any target equal to the number of Elves it devoured.');
    expect(JSON.stringify(f.abilities)).toContain('"q":"chosenNumber","link":"devoured","subtype":"Elf"');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative case: a word that is no creature type is not read ("the number of Zorbs it devoured")', () => {
    expect(fullyAutomated(face('Creature — Dragon', 'Devour 1\nWhen this creature enters, it deals damage to any target equal to the number of Zorbs it devoured.'))).toBe(false);
  });
});

describe('edh-b-27: "Discard the last card you drew this turn" as a cost (CR 118.3, 121.1; filter lastDrawnThisTurn)', () => {
  it('the cost discards exactly the card with that mark', () => {
    const f = face('Artifact', '{1}, Discard the last card you drew this turn: You gain 1 life.');
    expect(JSON.stringify(f.abilities)).toContain('"lastDrawnThisTurn":true');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative case: "the first card you drew this turn" stays a cost part the controller confirms (manual)', () => {
    expect(JSON.stringify(face('Artifact', '{1}, Discard the first card you drew this turn: You gain 1 life.').abilities)).toContain('{"kind":"manual","text":"Discard the first card you drew this turn"}');
  });
});

describe('edh-b-27: "X is the number of cards in an opponent\'s hand" defines the X of a cost (CR 107.3c; xIs handSize of an opponent)', () => {
  it('the X of the cost is the hand size of an opponent chosen on activation', () => {
    const f = face('Artifact', "{X}, {T}: You gain 1 life. X is the number of cards in an opponent's hand.");
    expect(JSON.stringify(f.abilities)).toContain('"xIs":{"q":"handSize","of":"anOpponent"}');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative case: "X is the number of cards in a player\'s hand" is not read', () => {
    expect(fullyAutomated(face('Artifact', "{X}, {T}: You gain 1 life. X is the number of cards in a player's hand."))).toBe(false);
  });
});

describe('edh-b-27: "that excess damage" in a damage trigger with an excess condition (CR 120.10, 603.4; model/lint-nodes.ts)', () => {
  it('with the intervening "if" on the damaged creature the excess of the event is read', () => {
    const f = face('Creature — Lizard', 'Whenever this creature deals combat damage to a creature, if that creature was dealt excess damage this turn, you get X {E}, where X is that excess damage.');
    expect(JSON.stringify(f.abilities)).toContain('{"q":"eventExcess"}');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative cases: no such condition, or damage dealt to a player', () => {
    expect(fullyAutomated(face('Creature — Lizard', 'Whenever this creature deals combat damage to a creature, you get X {E}, where X is that excess damage.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Lizard', 'Whenever this creature deals combat damage to a player, you get X {E}, where X is that excess damage.'))).toBe(false);
  });
});
