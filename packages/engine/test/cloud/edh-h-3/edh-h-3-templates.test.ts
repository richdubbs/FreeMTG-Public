/**
 * Commander group F, third wave, round edh-h-3 (list lanes-2026-11-10c/edh-h-3.txt): the template data of parser/templates/zz-cloud/edh-h-3.json (see the file) and the
 * round's parser, engine and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example
 * does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH3 from '../../../src/parser/templates/zz-cloud/edh-h-3.json';
import review from '../../m5/golden/cards/edh-h-3-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH3 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh3.may.haveSacrifice.theirChoice': ['Predatory Nightstalker'],
  'eff.edhh3.durFirst.gains.baseToughness': ['Chariot of the Sun'],
  'sta.edhh3.self.cantAttack.unlessAtLeastNOthers': ['Orcish Conscripts'],
  'sta.edhh3.self.cantBlock.unlessAtLeastNOthers': ['Orcish Conscripts'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-3 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-3.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-3.json');
    expect(files.indexOf('zz-cloud/edh-h-3.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-3.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh3.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh3\./);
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

describe('edh-h-3 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-3 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-3 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-3 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-3 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-3 parser, renderer and capability changes', () => {
  const face = (type: string, text: string) => parseCard(card('Example Thing', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
  it('CR 508.1c, 509.1b: "unless at least N other creatures attack" is the registered capability of unlessAlso with a count; a count of one, a filter other than any creature and "attack" for a blocker are not read', () => {
    expect(ENGINE_CAPABILITIES.has('feature:restrict.unlessAlso.attack')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:restrict.unlessAlso.form')).toBe(false);
    const ok = face('Creature — Orc', "~ can't attack unless at least three other creatures attack.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(bare(ok.abilities))).toContain('"unlessAlsoCount":3');
    for (const t of ["~ can't attack unless at least one other creature attacks.", "~ can't attack unless at least two other creatures block.", "~ can't attack unless at least two other Goblins attack.",
      "~ can't attack unless two other creatures attack.", "~ can't attack unless at least two creatures attack.", "Enchanted creature can't attack unless at least two other creatures attack."]) {
      expect(fullyAutomated(face('Creature — Orc', t)), t).toBe(false);
    }
  });
  it('CR 608.2c, 205.2a: "that creature card" names the card chosen from a revealed hand only when the choice was of creature cards (one card type)', () => {
    const lead = 'Target opponent reveals their hand. You choose ';
    const tail = " from it. You gain life equal to that creature card's toughness, then that player discards that card.";
    expect(fullyAutomated(face('Sorcery', `${lead}a blue creature card${tail}`))).toBe(true);
    expect(fullyAutomated(face('Sorcery', `${lead}a creature card${tail}`))).toBe(true);
    for (const d of ['a nonland card', 'an artifact card', 'an artifact creature card', 'a card']) expect(fullyAutomated(face('Sorcery', `${lead}${d}${tail}`)), d).toBe(false);
  });
  it('CR 118.12a, 608.2c: "X unless you pay C. If you pay, Y." is one payment with both outcomes; "if you do" there is not read as the payment', () => {
    const f = face('Enchantment', 'At the beginning of your upkeep, sacrifice ~ unless you pay {2}. If you pay, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    const pay = JSON.stringify(bare(f.abilities));
    expect(pay).toContain('"op":"pay"');
    expect(pay).toMatch(/"then":\[\{[^\]]*"op":"draw"/);
    expect(pay).toMatch(/"else":\[\{[^\]]*"op":"sacrifice"/);
    expect(fullyAutomated(face('Enchantment', 'At the beginning of your upkeep, sacrifice ~ unless you pay {2}. If you do, draw a card.'))).toBe(false);
    // another player's payment has no such form
    expect(fullyAutomated(face('Enchantment', 'At the beginning of your upkeep, sacrifice ~ unless target opponent pays {2}. If you pay, draw a card.'))).toBe(false);
  });
  it('CR 614.1c, 400.7, 601.2i: "another spell" in the history is read for a static that only replaces how the object itself enters; in any other static or trigger of a permanent it stays refused', () => {
    expect(fullyAutomated(face('Creature — Giant', "~ enters with two -1/-1 counters on it unless you've cast another blue spell this turn."))).toBe(true);
    expect(fullyAutomated(face('Creature — Giant', "~ gets +2/+2 as long as you've cast another blue spell this turn."))).toBe(false);
    expect(fullyAutomated(face('Creature — Giant', "Whenever ~ attacks, if you've cast another blue spell this turn, draw a card."))).toBe(false);
  });
  it('CR 613.1f, 613.4b: "gains A and has base toughness N" sets the toughness only (layer 7b) beside the grant (layer 6)', () => {
    const f = face('Artifact', '{1}: Until end of turn, target creature gains trample and has base toughness 4.');
    expect(fullyAutomated(f)).toBe(true);
    const j = JSON.stringify(bare(f.abilities));
    expect(j).toContain('{"layer":"7b","toughness":4}');
    expect(j).not.toContain('"power"');
  });
});
