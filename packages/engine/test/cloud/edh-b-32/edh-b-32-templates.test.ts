/**
 * Commander group B, round edh-b-32 (2026-11-10): the template data of parser/templates/zz-cloud/edh-b-32.json (see the file) and the round's
 * parser, renderer and engine changes, tested at the end of this file and in edh-b-32-scenarios.test.ts.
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
import edhB32 from '../../../src/parser/templates/zz-cloud/edh-b-32.json';
import review from '../../m5/golden/cards/edh-b-32-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB32 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'trg.edhb32.dealtExcess.one': ['Aegar, the Freezing Flame'],
  'eff.edhb32.forEachLifeLost.unlessYou': ['Oath of Lim-Dûl'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || t.kind === 'ability' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-32 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-32.json, path order: after edh-b-3, before edh-b-4) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-32.json');
    expect(files.indexOf('zz-cloud/edh-b-32.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-3.json'));
    expect(files.indexOf('zz-cloud/edh-b-32.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-4.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb32.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|kw)\.edhb32\./);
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

describe('edh-b-32 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-32 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-32 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-32 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-32 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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


describe('edh-b-32: "a Giant, Wizard, or spell you controlled dealt damage to it this turn" (CR 120.1, 603.4; parser/holes/edhb32.ts)', () => {
  it('one or more subtypes, then "or spell": the damage history of the permanent of the event', () => {
    const f = face('Creature — Giant', 'Whenever a creature an opponent controls is dealt excess damage, if an Elf, Goblin, Wizard, or spell you controlled dealt damage to it this turn, you gain 1 life.');
    expect(JSON.stringify(f.abilities)).toContain('"dealtDamageThisTurnBy":{"anyOf":[{"subtypes":["Elf","Goblin","Wizard"]},{"stackKind":"spell"}],"controller":"you"}');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative cases: "you control" (not the past tense), a word that is no subtype, a trigger with no object', () => {
    expect(fullyAutomated(face('Creature — Giant', 'Whenever a creature an opponent controls is dealt excess damage, if a Giant, Wizard, or spell you control dealt damage to it this turn, you gain 1 life.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Giant', 'Whenever a creature an opponent controls is dealt excess damage, if a Zorb, Wizard, or spell you controlled dealt damage to it this turn, you gain 1 life.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Giant', 'At the beginning of your upkeep, if a Giant, Wizard, or spell you controlled dealt damage to it this turn, you gain 1 life.'))).toBe(false);
  });
});

describe('edh-b-32: "it has dealt N or more damage to that player this turn" (CR 120.1, 603.4; parser/holes/edhb32.ts)', () => {
  it('the damage of this turn from the source of the event to the player of the event, added up', () => {
    const f = face('Creature — Ogre', 'Whenever this creature deals damage to a player, if it has dealt 7 or more damage to that player this turn, you draw a card.');
    expect(JSON.stringify(f.abilities)).toContain('"left":{"q":"happenedCount","event":{"ev":"damage","source":{"is":{"ref":"event","role":"source"}},"recipient":{"player":{"ref":"event","role":"recipient"}}},"scope":"turn","sum":"amount"},"op":">=","right":7');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative cases: "or less", and a trigger with no damaged player', () => {
    expect(fullyAutomated(face('Creature — Ogre', 'Whenever this creature deals damage to a player, if it has dealt 7 or less damage to that player this turn, you draw a card.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Ogre', 'Whenever this creature attacks, if it has dealt 7 or more damage to that player this turn, you draw a card.'))).toBe(false);
  });
});

describe('edh-b-32: "creatures that opponent or that planeswalker\'s controller controls" (CR 109.4, 115.1; parser/holes/filter.ts)', () => {
  it('after "target opponent or planeswalker": the target if it is a player, its controller if it is a planeswalker', () => {
    const f = face('Sorcery', "Test Card deals 2 damage to target opponent or planeswalker and 1 damage to each creature that opponent or that planeswalker's controller controls.");
    expect(JSON.stringify(f.abilities)).toContain('"anyOf":[{"controller":{"ref":"target","id":"t0"}},{"controller":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}}]');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative case: with no such target before it the phrase is not automated', () => {
    expect(fullyAutomated(face('Sorcery', "Test Card deals 1 damage to each creature that opponent or that planeswalker's controller controls."))).toBe(false);
  });
});

describe('edh-b-32: the state trigger "When a player other than ~\'s owner controls it" (CR 603.8, 108.3; parser/holes/edhb32.ts, parser/lower/scope.ts)', () => {
  it('names that player: "that player" and "the player" are the trigger\'s player role', () => {
    const f = face('Artifact Creature — Construct', "When a player other than Test Card's owner controls it, that player sacrifices it. If the player does, they lose 2 life.");
    const a = JSON.stringify(f.abilities);
    expect(a).toContain('"on":[{"ev":"state","cond":{"cond":"matches","object":{"ref":"self"},"filter":{"not":{"owner":"you"}}}}]');
    expect(a).toContain('"who":{"ref":"event","role":"player"}');
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the negative case: another state trigger names no player ("When you control no Islands, that player loses 2 life.")', () => {
    expect(fullyAutomated(face('Creature — Serpent', 'When you control no Islands, that player loses 2 life.'))).toBe(false);
  });
});
