/**
 * Commander group F, part 4, round edh-f-4 (2026-11-10): the template data of parser/templates/zz-cloud/edh-f-4.json (see the file) and the round's
 * parser and renderer changes, tested at the end of this file and in edh-f-4-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified and no network in this session).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF4 from '../../../src/parser/templates/zz-cloud/edh-f-4.json';
import review from '../../m5/golden/cards/edh-f-4-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF4 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf4.pump.group.dur.forEachOther.scaled': ['Hit // Run'],
  'eff.edhf4.obj.cantBlockThisTurn.becomesSubtype.inaddition': ['Coward // Killer'],
  'eff.edhf4.return.allBlockingOrBlockedByTarget.hand': ['Trial // Error'],
  'eff.edhf4.whenIt.becomesBlocked.thisTurn': ['Barreling Attack'],
  'eff.edhf4.effects.unless.playerSacrifices.choice': ['Ogre Marauder'],
  'sta.edhf4.exceptFor.twoGroups.cantAttack': ['Akron Legionnaire'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-4 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-4.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-4.json');
    expect(files.indexOf('zz-cloud/edh-f-4.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-4.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf4.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhf4\./);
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

describe('edh-f-4 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-4 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-4 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-f-4 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-4 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser and renderer changes -----------------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);

describe('edh-f-4: "a <description> is on the battlefield" is the existence of one such permanent, whoever controls it (CR 603.4, 110.1)', () => {
  it('reads "if a creature named X is on the battlefield" as `exists` over every battlefield, with the printed name', () => {
    const f = face('Creature — Fox', 'At the beginning of your upkeep, put a devotion counter on ~. Then if a creature named Example Relic is on the battlefield, you gain 1 life for each devotion counter on ~.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cond":{"cond":"exists","of":{"ref":"each","filter":{"types":["Creature"],"name":"Example Relic"}}}');
  });
  it('a description with a controller, a zone or "another" is not read by it (the negative cases)', () => {
    for (const w of ['Then if a creature you control is on the battlefield, you gain 1 life.', 'Then if another creature is on the battlefield, you gain 1 life.', 'Then if a creature card is on the battlefield in your graveyard, you gain 1 life.']) {
      expect(fullyAutomated(face('Sorcery', `Draw a card. ${w}`)), w).toBe(false);
    }
  });
});

describe('edh-f-4: "her controller" / "his controller" of a planeswalker named before is "its controller" (CR 608.2c, 608.2h, 109.4)', () => {
  it('reads the controller of the destroyed permanent; the gate says "her" only for an object the text called a planeswalker', () => {
    const her = face('Sorcery', 'Destroy target blue creature or blue planeswalker. If that permanent was a Jace planeswalker, her controller loses 3 life.');
    const its = face('Sorcery', 'Destroy target blue creature or blue planeswalker. If that permanent was a Jace planeswalker, its controller loses 3 life.');
    expect(fullyAutomated(her)).toBe(true);
    expect(jsonKey(her.abilities)).toBe(jsonKey(its.abilities));
    expect(JSON.stringify(her.abilities)).toContain('"who":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}');
    expect(fullyAutomated(face('Sorcery', 'Destroy target blue creature or blue planeswalker. If that permanent was a Jace planeswalker, his controller loses 3 life.'))).toBe(true);
  });
  it('"her controller" of a creature or an artifact does not pass the render gate (the negative case)', () => {
    expect(fullyAutomated(face('Sorcery', 'Destroy target creature. Her controller loses 3 life.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Destroy target artifact. His controller loses 3 life.'))).toBe(false);
  });
});

describe('edh-f-4: "for each other <description>" in a resolved group pump counts for each creature the others, not itself (CR 611.2c, 613.4c, 109.2)', () => {
  it('builds the count without the object being modified (`not: {is: subject}`)', () => {
    const s = json('Instant', 'Blocking creatures you control get +0/+1 until end of turn for each other blocking creature.');
    expect(s).toContain('"not":{"is":{"ref":"subject"}}');
    expect(s).not.toContain('"other":true');
  });
  it('without "other" the older template keeps the sentence (the negative case)', () => {
    const f = face('Instant', 'Blocking creatures you control get +0/+1 until end of turn for each blocking creature.');
    expect(f.templatesUsed).toContain('eff.edhv36.pump.group.dur.forEach.scaled');
    expect(f.templatesUsed).not.toContain('eff.edhf4.pump.group.dur.forEachOther.scaled');
  });
});

describe('edh-f-4: "target creature and each other creature that shares a creature type with it" (CR 205.3m, 608.2c)', () => {
  it('is the wording of the target and every other creature sharing a creature type with it', () => {
    const f = face('Instant', '~ deals 3 damage to target creature and each other creature that shares a creature type with it.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"sharesWith":{"with":{"ref":"target","id":"t0"},"quality":"creatureType"}');
  });
  it('a card type in common is not said so (the negative case)', () => {
    expect(fullyAutomated(face('Instant', '~ deals 3 damage to target creature and each other creature that shares a card type with it.'))).toBe(false);
  });
});

describe('edh-f-4: "can\'t block this turn and becomes a <type> in addition to its other types until end of turn" (CR 509.1a, 205.1b, 613.1d)', () => {
  it('is one instruction with the ban and the added creature type of the same object', () => {
    const s = json('Instant', "Target creature can't block this turn and becomes a Bear in addition to its other types until end of turn.");
    expect(s).toContain('"action":"block"');
    expect(s).toContain('"subtypes":{"add":["Bear"]}');
  });
});

describe('edh-f-4: "When that creature becomes blocked this turn" is a delayed trigger of that one creature, once (CR 603.7b, 603.7c, 509.3c)', () => {
  it('"it" inside is the creature that became blocked, the target of the sentence before', () => {
    const f = face('Instant', 'Target creature gains haste until end of turn. When that creature becomes blocked this turn, it gets +2/+2 until end of turn for each creature blocking it.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"event":{"ev":"becomesBlocked","attacker":{"is":{"ref":"target","id":"t0"}}}');
    expect(s).toContain('"once":true');
  });
});

describe('edh-f-4: an instruction "unless <player> sacrifices a <permanent> of their choice" (CR 118.12a, 701.21a)', () => {
  it('is a payment of that player with the instruction as what happens when it is not paid; a quoted ability granted for the turn goes on after its duration', () => {
    const f = face('Creature — Ogre', 'Whenever ~ attacks, it gains "~ can\'t be blocked" until end of turn unless defending player sacrifices a land of their choice.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"op":"pay","who":{"ref":"defending"},"cost":{"other":[{"kind":"sacrifice","filter":{"types":["Land"]},"count":1}]},"else":[');
  });
  it('only the defending player, one player the combat fixes, is read as the payer: a group ("each opponent") or an indefinite player ("an opponent") is not (review of edh-f-4)', () => {
    for (const who of ['each opponent', 'an opponent', 'each other player', 'any player']) {
      expect(fullyAutomated(face('Creature — Ogre', `Whenever ~ attacks, draw a card unless ${who} sacrifices a creature of their choice.`)), who).toBe(false);
    }
  });
  it('the older, longer templates keep their sentences (weak, design 6.3 rule 2)', () => {
    const f = face('Creature — Dragon', 'When ~ enters, it deals 4 damage to target opponent unless that player sacrifices a creature of their choice.');
    expect(f.templatesUsed).toContain('eff.edhn48.damage.unlessThatPlayerSacrifices');
    expect(f.templatesUsed).not.toContain('eff.edhf4.effects.unless.playerSacrifices.choice');
  });
});

describe('edh-f-4: "Sacrifice a <permanent>, a <permanent>, and ~" and "target creature blocking it" after the object paid its own sacrifice (CR 118.3, 602.2b, 701.21a)', () => {
  it('reads three sacrifice parts, the last the object itself', () => {
    const f = face('Creature — Cat', 'Sacrifice a creature named Example Relic, a creature named Example Boon, and ~: Draw three cards.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"other":[{"kind":"sacrifice","filter":{"types":["Creature"],"name":"Example Relic"},"count":1},{"kind":"sacrifice","filter":{"types":["Creature"],"name":"Example Boon"},"count":1},{"kind":"sacrifice","filter":{"self":true},"count":1,"self":true}]');
  });
  it('"blocking it" in the target phrase of an ability whose cost sacrificed the object is the object itself', () => {
    const f = face('Creature — Cat', '{B}, Sacrifice ~: Destroy target creature blocking it.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"blockingObject":{"ref":"self"}');
  });
  it('with no cost that names the object, "blocking it" has nothing to mean (the negative case)', () => {
    expect(fullyAutomated(face('Instant', 'Destroy target creature blocking it.'))).toBe(false);
  });
});
