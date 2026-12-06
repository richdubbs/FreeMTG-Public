/**
 * Commander group F, round edh-h-27: the template data of parser/templates/zz-cloud/edh-h-27.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-27-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH27 from '../../../src/parser/templates/zz-cloud/edh-h-27.json';
import review from '../../m5/golden/cards/edh-h-27-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH27 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh27.ifCardWithChosenName.gainLife.itsManaValue': ['Lammastide Weave'],
  'eff.edhh27.damageTo.cantBePreventedOrRedirected.dur': ['Whippoorwill'],
  'eff.edhh27.chooseNameAndNumber.revealLibrary.exactCount.damage.shuffle': ['Mindblaze'],
  'sta.edhh27.enchanted.untapstep.if': ['Cocoon'],
  'eff.edhh27.removeCounter.ifCant.sacrifice.counterAndFlyingOnEnchanted': ['Cocoon'],
  'eff.edhh27.sacrificeSelf.whenThatLeaves': ['Stangg'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-27 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-27.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-27.json');
    expect(files.indexOf('zz-cloud/edh-h-27.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-27.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh27.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh27\./);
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

describe('edh-h-27 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-27 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-27 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-27: the parser, lowering, engine-rule and renderer changes', () => {
  it('Lammastide Weave (CR 701.17a, 202.3): the life gained is the mana value of the very card the condition found; without the choice of a name, or with another amount, it is not this program', () => {
    const f = compiled('Instant', 'Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its mana value.');
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    const of = '{"ref":"each","filter":{"chosen":{"link":"chosenCardName","quality":"cardName"},"isCard":true,"is":{"ref":"bound","name":"them"},"zone":"any"}}';
    expect(json).toContain(`"cond":{"cond":"exists","of":${of}}`);
    expect(json).toContain(`"amount":{"q":"stat","stat":"manaValue","of":${of}}`);
    // review: several cards milled could hold several cards with the name: "its" has no one card, the wording stays manual
    expect(fullyAutomated(compiled('Instant', 'Choose a card name, then target player mills three cards. If a card with the chosen name was milled this way, you gain life equal to its mana value.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its mana value.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Choose a card name, then target player mills a card. If you control a Wizard, you gain life equal to its mana value.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its power.'))).toBe(false);
  });
  it('Whippoorwill (CR 615.12, 614.9): the new rule action redirectDamage is an engine capability, built only together with the prevention ban on the same object; "by" a creature or a player is not this effect', () => {
    expect(ENGINE_CAPABILITIES.has('rule:redirectDamage')).toBe(true);
    const f = compiled('Creature — Bird', "{T}: Target creature can't be regenerated this turn. Damage that would be dealt to that creature this turn can't be prevented or dealt instead to another permanent or player. When the creature dies this turn, exile the creature.");
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('{"s":"restrict","subject":{"ref":"target","id":"t0"},"mode":"cant","action":"preventDamage"},{"s":"restrict","subject":{"ref":"target","id":"t0"},"mode":"cant","action":"redirectDamage"}');
    expect(json.split('"kind":"object"').length).toBe(2); // one target for the three sentences
    expect(fullyAutomated(compiled('Instant', "Damage that would be dealt by target creature this turn can't be prevented or dealt instead to another permanent or player."))).toBe(false);
    expect(fullyAutomated(compiled('Instant', "Damage that would be dealt to target player this turn can't be prevented or dealt instead to another permanent or player."))).toBe(false);
    expect(fullyAutomated(compiled('Instant', "Damage that would be dealt to target creature this turn can't be dealt instead to another permanent or player."))).toBe(false);
  });
  it('Mindblaze (lower/join-edhh27.ts; CR 608.2d, 701.20a): the four sentences are one program only in exactly that run; without the shuffle, or with a hand, they are not', () => {
    const text = 'Choose a nonland card name and a number greater than 0. Target player reveals their library. If that library contains exactly the chosen number of cards with the chosen name, ~ deals 8 damage to that player. Then that player shuffles.';
    const f = compiled('Sorcery', text);
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"what":"cardName"');
    expect(json).toContain('"cardKind":"nonland"');
    expect(json).toContain('"what":"number","min":1');
    expect(json).toContain('"op":"==","right":{"q":"chosenNumber","link":"chosenNumber"}');
    expect(json.split('"kind":"player"').length).toBe(2); // one target player
    expect(json.endsWith('{"op":"shuffle","who":{"ref":"target","id":"t0"}}]}}]')).toBe(true); // the shuffle is outside the "if"
    expect(fullyAutomated(compiled('Sorcery', text.replace(' Then that player shuffles.', '')))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', text.replace('reveals their library', 'reveals their hand')))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', text.replace('exactly the chosen number', 'at least the chosen number')))).toBe(false);
  });
  it('Cocoon (lower/join-edhh27.ts; CR 122.1, 608.2c): "If you can\'t" is the branch taken with no counter of the kind; the static reads the Aura\'s counter', () => {
    const f = compiled('Enchantment — Aura', "Enchant creature you control\nEnchanted creature doesn't untap during your untap step if ~ has a pupa counter on it.\nAt the beginning of your upkeep, remove a pupa counter from ~. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying.");
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"action":"untapDuringUntapStep","when":{"cond":"matches","object":{"ref":"self"},"filter":{"counters":{"kind":"pupa"}}}');
    expect(json).toContain('"then":[{"op":"removeCounters","from":{"ref":"self"},"kind":"pupa","count":1}],"else":[{"op":"sacrifice","what":{"ref":"self"}}');
    expect(fullyAutomated(compiled('Enchantment — Aura', "Enchant creature you control\nAt the beginning of your upkeep, remove a pupa counter from ~. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains trample."))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment — Aura', "Enchant creature you control\nAt the beginning of your upkeep, remove a pupa counter from enchanted creature. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying."))).toBe(false);
  });
  it('Stangg (front/selfref.ts; CR 111.4, 201.2): right after "create", the card\'s name followed by capitalized words and ", a|an" is the token\'s name, never the card; elsewhere the name stays the card', () => {
    const c = parseCard(card('Stangg Example', 'Legendary Creature — Human Warrior', 'When Stangg Example enters, create Stangg Example Twin, a legendary 3/4 red and green Human Warrior creature token. Exile that token when Stangg Example leaves the battlefield. Sacrifice Stangg Example when that token leaves the battlefield.', { power: '3', toughness: '4' }), OPTS).faces[0]!;
    expect(fullyAutomated(c)).toBe(true);
    const json = JSON.stringify(c.abilities);
    expect(json).toContain('"token":{"name":"Stangg Example Twin"');
    expect(json).toContain('{"op":"delay","when":{"at":"event","event":{"ev":"zoneChange","subject":{"is":{"ref":"bound","name":"token"}},"from":"battlefield"}},"do":[{"op":"sacrifice","what":{"ref":"self"}}]');
    expect(json).toContain('"subject":{"self":true},"from":"battlefield"');
    // "sacrifice ~ when that token attacks" is not the leaving of the token
    expect(fullyAutomated(compiled('Creature — Human Warrior', 'When ~ enters, create a 2/2 green Bear creature token. Sacrifice ~ when that token attacks.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-27 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-27 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
