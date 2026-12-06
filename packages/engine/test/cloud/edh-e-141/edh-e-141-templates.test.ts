/**
 * Commander group E, round edh-e-141: the template data of parser/templates/zz-cloud/edh-e-141.json and the round's parser, lowering and
 * renderer changes (hole readings, anaphora, folds), tested at the end of this file and played in edh-e-141-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON;
 * near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10), checked
 * against the local index when it is present. CR cites cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE141 from '../../../src/parser/templates/zz-cloud/edh-e-141.json';
import review from '../../m5/golden/cards/edh-e-141-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE141 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rep.edhe141.self.discardedByOpponent.battlefield.counters': ['Dodecapod'],
  'eff.edhe141.choose.targetOpponent.moreLife': ['Keeper of the Flame'],
  'eff.edhe141.choose.targetOpponent.moreCreatures': ['Keeper of the Beasts'],
  'eff.edhe141.choose.targetOpponent.twoMoreCardsInHand': ['Keeper of the Mind'],
  'eff.edhe141.choose.targetOpponent.twoFewerCreatureCardsInGraveyard': ['Keeper of the Dead'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-e-141 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-141.json, path order: after edh-e-14, before edh-e-16) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-141.json');
    expect(files.indexOf('zz-cloud/edh-e-141.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-14.json'));
    expect(files.indexOf('zz-cloud/edh-e-141.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-16.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe141.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe141\./);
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

describe('edh-e-141 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-e-141 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-141 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-e-141: the renderer, parser and engine changes (one test each)', () => {
  const compiledText = (type: string, text: string) => compiled(type, text);
  it('parser/lower/trigger-zone.ts + ability.ts (CR 701.9a, 603.4, 113.6k; family discarded-by-opponent-self-moves): a discard by an opponent\'s spell or ability may move ~ out of the graveyard and have a board intervening if; a discard by your own is another JSON', () => {
    const a = compiledText('Instant', 'When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield.');
    expect(fullyAutomated(a)).toBe(true);
    const b = compiledText('Instant', 'When you discard this card, return this card from your graveyard to the battlefield.');
    expect(jsonKey(a.abilities) === jsonKey(b.abilities)).toBe(false);
    expect(fullyAutomated(compiledText('Enchantment', 'When a spell or ability an opponent controls causes you to discard this card, if you control a Plains, create a 4/4 white Avatar creature token with flying.'))).toBe(true);
    // the intervening if never reads the discarded card itself (it is in the graveyard)
    expect(fullyAutomated(compiledText('Enchantment', 'When a spell or ability an opponent controls causes you to discard this card, if this card is a creature card, draw a card.'))).toBe(false);
  });
  it('render/abil.ts (CR 113.6k, 400.3): the card discarded by an opponent is in its owner\'s graveyard when the trigger resolves, so "from your graveyard" is part of the words; a discard from a graveyard that is not yours is not read', () => {
    expect(fullyAutomated(compiledText('Creature — Golem', 'When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step.'))).toBe(true);
    expect(fullyAutomated(compiledText('Creature — Golem', 'When a spell or ability an opponent controls causes you to discard this card, return this card from a graveyard to the battlefield.'))).toBe(false);
  });
  it('rules/targets.ts#playerVsMatches (CR 115.1, 601.2c, 102.3; edh-e-129 players.vs extended): the comparison with the controller is part of the target spec; the other wordings (fewer life, "target player") are not read', () => {
    const a = compiledText('Creature — Human', '{R}, {T}: Choose target opponent who has more life than you do as you activate this ability. This creature deals 2 damage to that player.');
    expect(fullyAutomated(a)).toBe(true);
    expect(JSON.stringify(a.abilities)).toContain('atAnnouncement');
    expect(fullyAutomated(compiledText('Creature — Human', '{R}, {T}: Choose target opponent who has less life than you do as you activate this ability. This creature deals 2 damage to that player.'))).toBe(false);
    expect(fullyAutomated(compiledText('Creature — Human', '{R}, {T}: Choose target player who has more life than you do as you activate this ability. This creature deals 2 damage to that player.'))).toBe(false);
  });
  it('parser/holes/event.ts (CR 400.3, 603.6c): "leaves an opponent\'s graveyard" is the owner opponent\'s cards; "your graveyard" is the older reading with owner you', () => {
    const a = compiledText('Creature — Giant', 'Whenever a creature card leaves an opponent\'s graveyard, draw a card.');
    const b = compiledText('Creature — Giant', 'Whenever a creature card leaves your graveyard, draw a card.');
    expect(fullyAutomated(a)).toBe(true);
    expect(jsonKey(a.abilities) === jsonKey(b.abilities)).toBe(false);
    expect(fullyAutomated(compiledText('Creature — Giant', 'Whenever a creature card leaves each opponent\'s graveyard, draw a card.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-141 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-141 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
