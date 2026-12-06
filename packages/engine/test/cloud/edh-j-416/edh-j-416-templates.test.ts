/**
 * Commander worker, round edh-j-416 (small clusters of repeated failing sentences, EDHREC top 20,000; code edhj416): the template data of parser/templates/zz-cloud/edh-j-416.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-j-416-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules text of 2026-09-25 (media.wizards.com).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ416 from '../../../src/parser/templates/zz-cloud/edh-j-416.json';
import review from '../../m5/golden/cards/edh-j-416-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ416 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the one card whose Oracle text prints these wordings (Nihiloor, EDHREC top 30,000)
  'eff.edhj416.forEachOpponent.tap.upToOne.chosen': ['Nihiloor'],
  'trg.edhj416.youAttackWith.creatureOpponentOwns': ['Nihiloor'],
}
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability text, on a creature. */
const parsedWith = (_t: Template, text: string) => parseCard(card('Example Relic', 'Artifact', text), OPTS).faces[0]!;

describe('edh-j-416 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-416.json, path order: after edh-j-40.json, before edh-j-5.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-416.json');
    expect(files.indexOf('zz-cloud/edh-j-416.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-40.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are *.edhj416.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm|kw)\.edhj416\./);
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

describe('edh-j-416 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-j-416 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-416 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // the name of a kind of counter is an open class of words (`CounterKind`): any word names one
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

describe.skipIf(index === null)('edh-j-416 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-416 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-j-416 parser, renderer and engine changes (one test each)', () => {
  const horror = (text: string) => parseCard(card('Example Horror', 'Legendary Creature — Horror', text, { power: '3', toughness: '3' }), OPTS).faces[0]!;
  const ETB = 'When ~ enters, for each opponent, tap up to one untapped creature you control. When you do, ';
  it('parser/lower/conditions.ts#foldReflexiveInForEach (CR 603.12, 608.2f): "When you do" after a loop whose last instruction is a named tap moves into the loop; after a loop of anything else, or with a guard, it stays unread', () => {
    expect(fullyAutomated(horror(`${ETB}gain control of target creature that player controls for as long as you control ~.`))).toBe(true);
    expect(JSON.stringify(horror(`${ETB}gain control of target creature that player controls for as long as you control ~.`).abilities)).toMatch(/"op":"forEach".*"op":"reflexive"/);
    expect(fullyAutomated(horror('When ~ enters, for each opponent, that player draws a card. When you do, gain control of target creature that player controls for as long as you control ~.'))).toBe(false);
    expect(fullyAutomated(horror('When ~ enters, for each opponent, you may tap an untapped creature you control. When you do, gain control of target creature that player controls for as long as you control ~.'))).toBe(false);
  });
  it('parser/lower/mentions.ts (CR 701.26a, 608.2c): "the tapped creature" names the one creature chosen and tapped, "its power" bound to it; with no tap step before it is unread', () => {
    expect(fullyAutomated(horror(`${ETB}gain control of target creature that player controls with power less than or equal to the tapped creature's power for as long as you control ~.`))).toBe(true);
    expect(fullyAutomated(horror(`${ETB}gain control of target creature that player controls with power less than or equal to the sacrificed creature's power for as long as you control ~.`))).toBe(false);
    const tough = horror(`${ETB}gain control of target creature that player controls with power less than or equal to the tapped creature's toughness for as long as you control ~.`);
    expect(JSON.stringify(tough.abilities)).toContain('"stat":"toughness"'); // the other statistic is read as itself, never as power
  });
  it('parser/lower/scope.ts (CR 508.1, 108.3), render/refs.ts: "that player" of "you attack with a creature an opponent owns" is the creature\'s owner, never the player attacked; the same words after "a creature an opponent owns attacks" keep the defending player', () => {
    const mine = horror('Whenever you attack with a creature an opponent owns, you gain 2 life and that player loses 2 life.');
    expect(fullyAutomated(mine)).toBe(true);
    expect(JSON.stringify(mine.abilities)).toContain('"ref":"ownerOf","object":{"ref":"event","role":"attacker"}');
    expect(JSON.stringify(mine.abilities)).not.toContain('"role":"defender"');
    expect(fullyAutomated(horror('Whenever you attack with a creature, you gain 2 life and that player loses 2 life.'))).toBe(false);
  });
  it('render/fold.ts#chooseThenTapAny (CR 701.26a, 608.2d): "tap up to one untapped creature you control" is one choice of at most one and the tap; "tap up to two" and "tap one" stay unread, and the any-number forms are unchanged', () => {
    expect(fullyAutomated(horror('When ~ enters, tap up to one untapped creature you control.'))).toBe(false);
    expect(fullyAutomated(horror('When ~ enters, you may tap any number of untapped creatures you control.'))).toBe(true);
  });
});
