/**
 * Commander group F, round edh-h-21 (not-full Commander cards of any EDHREC rank, list lanes-2026-11-10c/edh-h-1.txt, second round): the template data of parser/templates/zz-cloud/edh-h-21.json
 * (see the file) and the round's parser and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2).
 * Examples are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH21 from '../../../src/parser/templates/zz-cloud/edh-h-21.json';
import review from '../../m5/golden/cards/edh-h-21-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH21 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh21.eachPlayerDealtDamageThisWay.getsEmblem': ['Chandra, Fire of Kaladesh // Chandra, Roaring Flame'],
  'eff.edhh21.chooseTargetAndTargets.destroyOneOfThem.atRandom': ['Capricious Efreet'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/i.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  /^Equipped /.test(text) ? card('Example Blade', 'Artifact — Equipment', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-21 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-21.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-21.json');
    expect(files.indexOf('zz-cloud/edh-h-21.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-21.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh21.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh21\./);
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

describe('edh-h-21 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-21 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-21 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

const spell = (text: string, type = 'Sorcery') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const perm = (text: string, type = 'Creature — Troll') => parseCard(card('Example Troll', type, text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

describe('edh-h-21 parser and renderer changes (one test per change)', () => {
  it('parser/holes/qty.ts, render/qty.ts (CR 120.1, 120.3): "the damage dealt to you so far this turn by <sources>" is the turn\'s damage to you from sources of that description, added up', () => {
    const f = spell('You gain X life, where X is twice the damage dealt to you so far this turn by creatures.', 'Instant');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"event":{"ev":"damage","source":{"types":["Creature"]},"recipient":{"player":{"ref":"you"}}},"scope":"turn","sum":"amount"');
    expect(fullyAutomated(spell('You gain life equal to the damage dealt to you so far this turn by red sources.', 'Instant')) ? JSON.stringify(spell('You gain life equal to the damage dealt to you so far this turn by red sources.', 'Instant').abilities).includes('"source":{') : true).toBe(true);
    for (const near of [
      'You gain X life, where X is twice the damage dealt to you so far this turn by an artifact.',
      'You gain X life, where X is twice the damage dealt to you so far this game by artifacts.',
      'You gain X life, where X is twice the damage dealt to target opponent so far this turn by artifacts.',
      'You gain X life, where X is twice the damage dealt to you so far this turn by artifacts you control.',
      'You gain X life, where X is twice the damage dealt so far this turn by artifacts.',
      'You gain X life, where X is the damage dealt to you so far this turn by attacking creatures.', // a description the history cannot answer (review)
      'You gain X life, where X is the damage dealt to you so far this turn by tapped artifacts.',
    ]) expect(fullyAutomated(spell(near, 'Instant')), near).toBe(false);
  });
  it('parser/holes/cond.ts, render/cond.ts (CR 120.1, 603.4): "~ has dealt N or more damage this turn" is the object\'s own damage of the turn added up; other subjects and scopes are not read', () => {
    const f = perm('{T}: Example Troll deals 1 damage to target player or planeswalker. If Example Troll has dealt 4 or more damage this turn, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"left":{"q":"happenedCount","event":{"ev":"damage","source":{"self":true}},"scope":"turn","sum":"amount"},"op":">=","right":4');
    for (const near of [
      '{T}: Example Troll deals 1 damage to target player or planeswalker. If Example Troll has dealt 4 or fewer damage this turn, draw a card.',
      '{T}: Example Troll deals 1 damage to target player or planeswalker. If Example Troll has dealt 4 or more damage this game, draw a card.',
      '{T}: Example Troll deals 1 damage to target player or planeswalker. If Example Troll has dealt 4 or more combat damage this turn, draw a card.',
      '{T}: Example Troll deals 1 damage to target player or planeswalker. If a creature has dealt 4 or more damage this turn, draw a card.',
    ]) expect(fullyAutomated(perm(near)), near).toBe(false);
  });
  it('parser/lower/join-edhh21.ts, render/fold-edhd28.ts (CR 115.1, 608.2b, 608.2d): "Choose target A and up to two target B. Destroy one of them at random." is one instruction over both groups of targets', () => {
    const f = spell("Choose target artifact you control and up to two target artifacts you don't control. Destroy one of them at random.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"is":{"ref":"union","of":[{"ref":"target","id":"t0"},{"ref":"target","id":"t1"}]}');
    // one group of targets stays edh-e-3's reading (another JSON); other verbs and a pick by a player are not this instruction
    const one = spell('Choose two target artifacts. Destroy one of them at random.');
    expect(fullyAutomated(one)).toBe(true);
    expect(JSON.stringify(one.abilities)).not.toContain('"union"');
    for (const near of [
      "Choose target artifact you control and up to two target artifacts you don't control. Destroy one of them.",
      "Choose target artifact you control and up to two target artifacts you don't control. Destroy two of them at random.",
      "Choose target artifact you control and up to two target artifacts you don't control. Return one of them at random to its owner's hand.",
    ]) { const n = spell(near); expect(fullyAutomated(n) && jsonKey(n.abilities) === jsonKey(f.abilities), near).toBe(false); }
  });
  it('render/steps-lasting.ts (CR 114.1, 120.3): the emblem of the players a damage step dealt damage to; "each opponent gets an emblem" (edh-replace-4) is another instruction', () => {
    const a = spell('Example Plan deals 2 damage to each opponent. Each player dealt damage this way gets an emblem with "Creatures you control get -1/-1."');
    const b = spell('Example Plan deals 2 damage to each opponent. Each opponent gets an emblem with "Creatures you control get -1/-1."');
    expect(fullyAutomated(a)).toBe(true);
    expect(fullyAutomated(b)).toBe(true);
    expect(jsonKey(a.abilities)).not.toBe(jsonKey(b.abilities));
    // with no damage instruction before it there is nobody to name
    expect(fullyAutomated(spell('Each player dealt damage this way gets an emblem with "Creatures you control get -1/-1."'))).toBe(false);
    expect(fullyAutomated(spell('You gain 2 life. Each player dealt damage this way gets an emblem with "Creatures you control get -1/-1."'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-21 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-21 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
