/**
 * Commander group E, round edh-e-63 (code edhe63): the template data of parser/templates/zz-cloud/edh-e-63.json (see the file) and the round's renderer and permission changes, tested at the
 * end of this file and in edh-e-63-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON; near-miss mutations fail or
 * differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10), checked against the local index when it is present.
 */
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE63 from '../../../src/parser/templates/zz-cloud/edh-e-63.json';
import review from '../../m5/golden/cards/edh-e-63-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE63 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on one
 * card, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe63.exile.top.faceDown.perOpponent': ['Wall of Mourning'],
  'eff.edhe63.exile.them.fromYourGraveyard': ['Toluz, Clever Conductor'],
  'eff.edhe63.linked.theCards.ownersHand': ['Toluz, Clever Conductor'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a trigger on an artifact creature, "this artifact" / "this Vehicle" / "this planeswalker" on such a permanent, a static ability on an enchantment, else a sorcery. */
const parsedWith = (t: Template, text: string) => parseCard(
  /^(Whenever|When|At the beginning)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' })
    : /this artifact/.test(text) ? card('Example Relic', 'Artifact', text)
      : /this Vehicle/.test(text) ? card('Example Cart', 'Artifact — Vehicle', text, { power: '3', toughness: '3' })
        : /this planeswalker/.test(text) ? card('Example Sage', 'Legendary Planeswalker — Example', text, { loyalty: '3' })
      : t.kind === 'static' ? card('Example Shrine', 'Enchantment', text) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-63 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-63.json, path order: after edh-e-6.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-63.json');
    expect(files.indexOf('zz-cloud/edh-e-63.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-6.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status; ids are *.edhe63.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|kw)\.edhe63\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the card that prints the wording', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`) || g.verified.includes(`${t.id})`)).map((g) => g.card);
      if (NARROW[t.id] !== undefined) for (const n of NARROW[t.id]!) expect(cards, t.id).toContain(n);
      else expect(cards.length, t.id).toBeGreaterThanOrEqual(3);
    }
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'additional', 'except', "can't", 'would', 'next', 'then', 'during']) {
        if (words.includes(w)) expect((t.consumes ?? []).join(' ').split(' '), `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-e-63 guard G9 (design 6.8): examples and counter-examples', () => {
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
    }, 120_000);
  }
});

/** Near-miss mutations of one example (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} if able.`, `${body} until end of turn.`];
  const swaps: [RegExp, string][] = [[/creatures/, 'artifacts'], [/exile/i, 'Destroy'], [/stun/, 'shield'], [/hand/, 'graveyard'], [/other/, 'each'], [/planeswalker type/, 'creature type']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-63 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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
    }, 120_000);
  }
});

describe('edh-e-63 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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
    }, 120_000); // like the other rounds' G2 guards: one parse per word of each example
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-63 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-63 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

/** The renderer and permission changes of the round: each wording in a synthetic card, with the near misses that must stay out. */
const asCard = (text: string, type = 'Sorcery') => card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {});
/** The card's own automation level. */
const isFull = (text: string, type?: string): boolean => compileCard(asCard(text, type)).automation.level === 'full' && fullyAutomated(parseCard(asCard(text, type), OPTS).faces[0]!);
const LINK_EXILE = 'Whenever ~ attacks, exile the top card of your library.\n';

describe('edh-e-63: "exile a card from the top of your library face down for each opponent you have" (render/fold-edhe63.ts)', () => {
  it('CR 406.3, 102.3, 608.2h, 607.2a: automated and rendered back, and it is the exile a later "put a card exiled with ~ into its owner\'s hand" is linked to; other counts, zones or sides stay manual', () => {
    expect(isFull('Whenever ~ attacks, exile a card from the top of your library face down for each opponent you have.', 'Creature — Wall')).toBe(true);
    expect(isFull('Whenever ~ attacks, exile a card from the top of your library face down for each opponent you have.\nAt the beginning of your end step, put a card exiled with ~ into its owner\'s hand.', 'Creature — Wall')).toBe(true);
    expect(isFull('Whenever ~ attacks, exile a card from the top of your library face down for each opponent.', 'Creature — Wall')).toBe(false); // another wording of the count: not claimed by this round
    expect(isFull('Whenever ~ attacks, exile a card from the top of your library face up for each opponent you have.', 'Creature — Wall')).toBe(false);
    expect(isFull('Whenever ~ attacks, exile a card from the bottom of your library face down for each opponent you have.', 'Creature — Wall')).toBe(false);
    expect(isFull('Whenever ~ attacks, exile a card from the top of target opponent\'s library face down for each opponent you have.', 'Creature — Wall')).toBe(false);
    expect(isFull('Whenever ~ attacks, exile two cards from the top of your library face down for each opponent you have.', 'Creature — Wall')).toBe(false);
  });
});

describe('edh-e-63: "exile them from your graveyard" after a batch discard trigger (render/fold-edhe63.ts)', () => {
  it('CR 603.2c, 701.13a, 400.7: only the batch trigger\'s "them"; a single discard says "it" (older template), another player\'s graveyard or hand stays manual', () => {
    expect(isFull('Whenever you discard one or more nonland cards, exile them from your graveyard.', 'Creature — Wizard')).toBe(true);
    expect(isFull('Whenever you discard one or more nonland cards, exile them from your graveyard.\nWhenever ~ dies, put the cards exiled with ~ into their owner\'s hand.', 'Creature — Wizard')).toBe(true);
    expect(isFull('Whenever you discard one or more nonland cards, exile them from your graveyard.\nWhenever ~ dies, put the cards exiled with it into their owner\'s hand.', 'Creature — Wizard')).toBe(true);
    expect(isFull('Whenever you discard a nonland card, exile it from your graveyard.', 'Creature — Wizard')).toBe(true); // the older template, unchanged
    expect(isFull('Whenever you discard a nonland card, exile them from your graveyard.', 'Creature — Wizard')).toBe(false);
    expect(isFull('Whenever you discard one or more nonland cards, exile them from your hand.', 'Creature — Wizard')).toBe(false);
    expect(isFull('Whenever you discard one or more nonland cards, exile them from their owners\' graveyards.', 'Creature — Wizard')).toBe(false);
    expect(isFull('Whenever you discard one or more nonland cards, exile them from your graveyard.\nWhenever ~ dies, put the cards exiled with ~ into your hand.', 'Creature — Wizard')).toBe(false); // your hand, not their owners\'
  });
});

