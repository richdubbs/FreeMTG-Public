/**
 * Commander group B, round edh-b-34 (EDHREC ranks 10,001-30,000, the hard remainder): the template data of parser/templates/zz-cloud/edh-b-34.json (see the file) and the
 * round's parser and renderer changes, tested at the end of this file and in edh-b-34-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB34 from '../../../src/parser/templates/zz-cloud/edh-b-34.json';
import review from '../../m5/golden/cards/edh-b-34-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB34 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhb34.obj.protectionFromCardTypesOfExiledCard': ['Mirror Golem'],
  'eff.edhb34.each.deals.toTheCreatureItsAttachedTo': ['Aura Barbs'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-34 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-34.json, path order: after edh-b-3, before edh-b-4) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-34.json');
    expect(files.indexOf('zz-cloud/edh-b-34.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-3.json'));
    expect(files.indexOf('zz-cloud/edh-b-34.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-4.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb34.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb34\./);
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

describe('edh-b-34 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-34 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-34 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-34 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-34 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes ----------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const level = (type: string, text: string): string => compileCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {})).automation.level;

describe('edh-b-34 "the exploited creature" (parser/lower/scope.ts, model/lint-roles.ts, render/refs.ts; CR 702.110b)', () => {
  it('is the object role of the exploit event, in the trigger of an exploit only', () => {
    const f = face('Creature — Zombie', "Exploit\nWhen ~ exploits a creature, you gain life equal to the exploited creature's toughness.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"ref":"event","role":"object"}');
  });
  it('"that creature" and "it" do not name it, and no other trigger has an exploited creature (the negative cases)', () => {
    expect(level('Creature — Zombie', "Exploit\nWhen ~ exploits a creature, you gain life equal to that creature's toughness.")).not.toBe('full');
    expect(level('Creature — Zombie', "When ~ enters, you gain life equal to the exploited creature's toughness.")).not.toBe('full');
    expect(level('Creature — Zombie', "Whenever you sacrifice a creature, you gain life equal to the exploited creature's toughness.")).not.toBe('full');
  });
});

describe('edh-b-34 same names (parser/holes/filter.ts, parser/lower/links.ts, parser/lower/anaphora.ts, render/np.ts; CR 201.2)', () => {
  it('"with the same name as another permanent" compares each permanent with the others, and ", except for basic lands" leaves those out of the whole group', () => {
    const f = face('Enchantment', 'When ~ enters, destroy each permanent with the same name as another permanent, except for basic lands.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"filter":{"sharesWith":{"with":{"ref":"each","filter":{}},"quality":"name","other":true},"not":{"supertypes":["Basic"],"types":["Land"]}}');
  });
  it('"all other permanents with that name" is the name of the permanent that entered, only where no card name was chosen', () => {
    const f = face('Enchantment', 'Whenever a nonland permanent enters, destroy all other permanents with that name.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"not":{"is":{"ref":"event","role":"subject"}},"sharesWith":{"with":{"ref":"event","role":"subject"},"quality":"name"}');
    const chosen = face('Enchantment', 'As ~ enters, choose a card name.\nWhenever a nonland permanent enters, destroy all other permanents with that name.');
    expect(JSON.stringify(chosen.abilities)).not.toContain('"role":"subject"},"quality":"name"');
    expect(JSON.stringify(chosen.abilities)).toContain('"chosen":{"link":"cardName"');
  });
  it('"that name" with no permanent entering and no name chosen stays unread (the negative cases)', () => {
    expect(level('Enchantment', 'At the beginning of your upkeep, destroy all other permanents with that name.')).not.toBe('full');
    expect(level('Enchantment', 'When ~ enters, destroy all other permanents with that name.')).not.toBe('full');
    expect(level('Sorcery', 'Destroy all permanents with that name.')).not.toBe('full');
  });
  it('a same-name group "your opponents control" joined to a target an opponent controls is read on a permanent (Deputy of Detention\'s rule); joined to any target it is not', () => {
    expect(level('Enchantment', 'When ~ enters, exile target creature an opponent controls and all other creatures your opponents control with the same name as that creature.')).toBe('full');
    expect(level('Enchantment', 'When ~ enters, exile target creature and all other creatures your opponents control with the same name as that creature.')).not.toBe('full');
  });
});

describe('edh-b-34 "that is snow or could produce {C}" (parser/holes/filter.ts, rules/filter.ts, render/np.ts; CR 205.4a, 106.7)', () => {
  it('is one of two descriptions, the snow supertype or a mana ability that could produce colorless mana', () => {
    const f = face('Sorcery', 'Destroy target land that is snow or could produce {C}.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"anyOf":[{"supertypes":["Snow"]},{"couldProduceMana":"C"}]');
  });
  it('other colors, "could produce" alone and a static ability with it are not read (the negative cases)', () => {
    expect(level('Sorcery', 'Destroy target land that is snow or could produce {G}.')).not.toBe('full');
    // (review) a card outside the battlefield has no mana ability that could produce mana now
    expect(level('Sorcery', 'Search your library for a land card that is snow or could produce {C}, put it onto the battlefield, then shuffle.')).not.toBe('full');
    expect(level('Sorcery', 'Exile target creature card from a graveyard that is snow or could produce {C}.')).not.toBe('full');
    expect(level('Enchantment', 'Lands that are snow or could produce {C} have "{T}: Add {C}."')).not.toBe('full');
  });
});

describe('edh-b-34 engine capabilities', () => {
  it('the new forms are advertised', () => {
    for (const c of ['feature:layer6.protectionFromCardTypesOf', 'ref:hostOf']) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
  });
  it('protection from the card types of anything but the linked exiled card, and the host of anything but the object an instruction is at, are not automated', () => {
    expect(level('Artifact Creature — Golem', "~ has protection from each of the exiled card's card types.")).not.toBe('full'); // no ability of the card exiles
    expect(level('Instant', "Target Aura deals 2 damage to the creature it's attached to.")).not.toBe('full');
  });
});
