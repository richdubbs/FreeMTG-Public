/**
 * Commander group B, round edh-b-22 (2026-11-10): the template data of parser/templates/zz-cloud/edh-b-22.json (see the file) and the round's
 * parser, renderer and engine changes, tested at the end of this file and in edh-b-22-scenarios.test.ts.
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
import edhB22 from '../../../src/parser/templates/zz-cloud/edh-b-22.json';
import review from '../../m5/golden/cards/edh-b-22-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB22 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'trg.edhb22.redCreatureOrSpell.dealsDamage': ['Justice'],
  'sta.edhb22.legendRule.exempt.exactlyTwoNamed': ['Brothers Yamazaki'],
  'kw.edhb22.modular.sunburst': ['Arcbound Wanderer'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || t.kind === 'ability' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-22 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-22.json, path order: after edh-b-2, before edh-b-3) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-22.json');
    expect(files.indexOf('zz-cloud/edh-b-22.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-2.json'));
    expect(files.indexOf('zz-cloud/edh-b-22.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-3.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb22.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|kw)\.edhb22\./);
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

describe('edh-b-22 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-22 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-22 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-22 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-22 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    // a keyword variant with no slot ("Modular--Sunburst") is one fixed keyword line (items of a keyword line with a dash are not split at commas): its examples can only hold that
    // line, so they are exempt (as cloud c2 and edh-b-7 exempt a pattern with no slot); named in the round's record
    const withSlots = MECH.filter((t) => t.id !== 'kw.edhb22.modular.sunburst');
    const verbatim = withSlots.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});




// ---- the round's parser, renderer and model changes ---------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string, name = 'Test Card') => parseCard(card(name, type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-b-22: "if enchanted Equipment is attached to a creature, destroy that creature" (CR 301.5, 303.4, 603.4; ObjRef attachedTo.of)', () => {
  const HEX = 'Enchant Equipment\nAt the beginning of your upkeep, if enchanted Equipment is attached to a creature, that creature gets -1/-1 until end of turn.';
  it('the condition and "that creature" name the permanent the enchanted permanent is attached to', () => {
    const f = face('Enchantment — Aura', HEX);
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"interveningIf":{"cond":"matches","object":{"ref":"attachedTo","of":{"ref":"attachedTo"}},"filter":{"types":["Creature"]}}');
    expect(s).toContain('"affects":{"ref":"attachedTo","of":{"ref":"attachedTo"}}');
  });
  it('the negative cases: "it" and "that permanent" have no unique antecedent after that condition; "that Equipment" is not the creature', () => {
    for (const tail of ['destroy it.', 'destroy that permanent.']) {
      const f = face('Enchantment — Aura', `Enchant Equipment\nAt the beginning of your upkeep, if enchanted Equipment is attached to a creature, ${tail}`);
      expect(JSON.stringify(f.abilities).includes('"what":{"ref":"attachedTo","of"'), tail).toBe(false);
    }
    expect(JSON.stringify(face('Enchantment — Aura', 'Enchant Equipment\nAt the beginning of your upkeep, if enchanted Equipment is attached to a creature, destroy that creature.').abilities)).toContain('"steps":[{"op":"destroy","what":{"ref":"attachedTo","of":{"ref":"attachedTo"}}}]');
  });
  it('"as long as ~ is attached to a creature" keeps its reading (the source\'s own host, std-ru)', () => {
    const f = face('Artifact — Equipment', "As long as ~ is attached to a creature, you don't lose the game for having 0 or less life.\nEquip {1}");
    expect(JSON.stringify(f.abilities)).toContain('"condition":{"cond":"matches","object":{"ref":"attachedTo"},"filter":{"types":["Creature"]}}');
  });
});

describe('edh-b-22: "that creature\'s or spell\'s controller" (CR 109.4, 120.1; parser/holes/player.ts)', () => {
  it('is the controller of the source of the damage the trigger is about', () => {
    const f = face('Enchantment', "Whenever a red creature or spell deals damage, that creature's or spell's controller loses 1 life.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"who":{"ref":"controllerOf","object":{"ref":"event","role":"source"}}');
  });
  it('the negative case: in a trigger with no damage source the phrase is not automated (model/lint-roles.ts)', () => {
    expect(fullyAutomated(face('Enchantment', "Whenever a creature dies, that creature's or spell's controller loses 1 life."))).toBe(false);
  });
});

describe('edh-b-22: "its total toxic value" (CR 702.164b; Quantity stat toxic)', () => {
  it('is read as a number of the object named', () => {
    const f = face('Sorcery', "Target creature's controller draws cards equal to its total toxic value.");
    expect(JSON.stringify(f.abilities)).toContain('"q":"stat","stat":"toxic"');
  });
  it('the negative case: "its toxic value" without "total" is not this number', () => {
    expect(JSON.stringify(face('Sorcery', "Target creature's controller draws cards equal to its toxic value.").abilities)).not.toContain('"stat":"toxic"');
  });
});

describe('edh-b-22: "Modular--Sunburst" is modular with the sunburst number, not two keywords (CR 702.43a, 702.44c)', () => {
  it('builds one modular ability whose number is the colors of mana spent', () => {
    const f = face('Artifact Creature — Golem', 'Modular--Sunburst');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"keyword":"modular","amount":{"q":"colorsSpent"}');
    expect(JSON.stringify(f.abilities)).not.toContain('"keyword":"sunburst"');
  });
  it('"Modular 2" and "Sunburst" keep their own readings', () => {
    expect(JSON.stringify(face('Artifact Creature — Golem', 'Modular 2').abilities)).toContain('"keyword":"modular","amount":2');
    expect(JSON.stringify(face('Artifact Creature — Golem', 'Sunburst').abilities)).toContain('"keyword":"sunburst"');
  });
});
