/**
 * Commander round edh-e-157 (group E): the template data of parser/templates/zz-cloud/edh-e-157.json ("it gets +2/+2 until end of turn and deals 2 damage to each opponent" after a
 * trigger that names two candidates for "it", "Until your next turn, up to one target creature attacks a player each combat if able", "If you do, the first creature assigns no combat damage
 * this turn" after a blocked-creature trigger). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not
 * parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings
 * (design 6.10), checked against the local index when it is present. The behavior is in edh-e-157-scenarios.test.ts. CR cites checked against the 2026-09-25 comprehensive rules text.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE157 from '../../../src/parser/templates/zz-cloud/edh-e-157.json';
import review from '../../m5/golden/cards/edh-e-157-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE157 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one or two
 * cards of the game, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe157.attacksAPlayer.eachCombat.dur': ['Nahiri, the Unforgiving'],
  'eff.edhe157.theFirstCreature.assignsNoCombatDamage': ['Laccolith Rig'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card in which an example is an ability of the right kind. */
const SPELL = new Set<string>(['eff.edhe157.attacksAPlayer.eachCombat.dur']);
const AURA = new Set<string>(['eff.edhe157.theFirstCreature.assignsNoCombatDamage']);
const parsedWith = (t: Template, text: string) => {
  if (SPELL.has(t.id)) return parseCard(card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
  if (AURA.has(t.id)) return parseCard(card('Example Rigging', 'Enchantment — Aura', `Enchant creature\n${text}`), OPTS).faces[0]!;
  return parseCard(card('Example Relic', 'Artifact Creature — Golem', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
};

describe('edh-e-157 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-157.json, path order: after edh-e-145) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-157.json');
    expect(files.indexOf('zz-cloud/edh-e-157.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-145.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are eff./sta./rid.edhe157.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rid)\.edhe157\./);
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

describe('edh-e-157 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bred or green\b/, 'red and green'], [/\bwhite or blue\b/, 'white and blue'], [/\b(\d+) or greater\b/, '$1 or less'], [/\bfrom the top of your library\b/, 'from your graveyard'],
    [/\bgreater\b/, 'less'], [/\byou cast\b/, 'your opponents cast'], [/\bless to cast\b/, 'more to cast'], [/\bcascade\b/, 'storm'], [/\bthis turn\b/, 'until your next turn'],
    [/\bits owner's hand\b/, 'your hand'], [/\bthe exiled card\b/, 'an exiled card'], [/\bwithout paying its mana cost\b/, 'by paying its mana cost'], [/\ba target\b/, 'the target'],
    [/\bto ~\b/, 'to target creature'], [/\bgets\b/, 'gains'], [/\bpay life\b/, 'lose life'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-157 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-157 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (words.findIndex((x) => x.startsWith('(')) !== -1 && words.findIndex((x) => x.startsWith('(')) <= i) return; // reminder text is not judged (CR 207.2)
          if (words.indexOf('--') > i) return; // an ability word before "--" is free text (CR 207.2c), not nonsense
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1): "a blorfty counter" is a counter kind, not nonsense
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

describe.skipIf(index === null)('edh-e-157 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-157 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-e-157 parser, renderer and engine changes (one test each)', () => {
  const face = (text: string, type = 'Artifact Creature — Golem') => parseCard(card('Example Relic', type, text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  it('statics/requirements.ts and render/fold-edhd53.ts (CR 508.1d): "attacks a player each combat if able" is a requirement to attack some player; it is said only for that shape, and "attacks that player" keeps its own wording', () => {
    expect(fullyAutomated(parseCard(card('Example Plan', 'Sorcery', 'Until your next turn, up to one target creature attacks a player each combat if able.'), OPTS).faces[0]!)).toBe(true);
    expect(fullyAutomated(parseCard(card('Example Plan', 'Sorcery', 'Until your next turn, up to one target creature attacks a planeswalker each combat if able.'), OPTS).faces[0]!)).toBe(false);
    expect(fullyAutomated(parseCard(card('Example Plan', 'Sorcery', 'Until your next turn, up to one target creature attacks each combat if able.'), OPTS).faces[0]!)).toBe(false);
  });
  it('render/stat.ts (CR 608.2c, 510.1): "the first creature" is said for the creature of a trigger\'s event only after another creature was named; the same step after a plain trigger is not that wording', () => {
    expect(fullyAutomated(parseCard(card('Example Rigging', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature becomes blocked, you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn.'), OPTS).faces[0]!)).toBe(true);
    expect(fullyAutomated(face('When ~ enters, the first creature assigns no combat damage this turn.'))).toBe(false);
  });
  it('parser/lower/join-edhe157.ts (CR 608.2c, 603.2): "it" is the creature in "Whenever ~ becomes the target of a spell, it gets +2/+2 until end of turn and deals 2 damage to each opponent"; in no other trigger', () => {
    expect(fullyAutomated(face('Whenever ~ becomes the target of a spell, it gets +2/+2 until end of turn and deals 2 damage to each opponent.'))).toBe(true);
    expect(JSON.stringify(face('Whenever ~ becomes the target of a spell, it gets +2/+2 until end of turn and deals 2 damage to each opponent.').abilities)).toContain('"affects":{"ref":"self"}');
    for (const t of [
      'Whenever another creature enters, it gets +2/+2 until end of turn and deals 2 damage to each opponent.',
      'Whenever ~ or another creature you control enters, it gets +1/+1 until end of turn and deals 1 damage to each opponent.',
      'Whenever you cast a spell, it gets +2/+2 until end of turn and deals 2 damage to each opponent.',
      'Whenever ~ becomes the target of an ability, it gets +2/+2 until end of turn and deals 2 damage to each opponent.',
      'When ~ enters, return target creature card from your graveyard to the battlefield. It gets +1/+1 until end of turn and deals 1 damage to each opponent.',
    ]) expect(fullyAutomated(face(t)), t).toBe(false);
  });
  it('render/stat.ts (CR 608.2c, 510.1): "the first creature" is not said after a trigger that is not a creature becoming blocked', () => {
    expect(fullyAutomated(parseCard(card('Example Rigging', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature blocks, you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn.'), OPTS).faces[0]!)).toBe(false);
  });
});
