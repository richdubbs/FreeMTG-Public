/**
 * Commander round edh-j-1 (group B/D, part K=1): the template data of parser/templates/zz-cloud/edh-j-1.json ("If ~ is your commander, choose a color before the game begins. ~ is the
 * chosen color." and "When you cast a <spell> for the first time this turn, <effects>"). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render
 * gate (G6); every counter-example does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated
 * card (G2). Examples are synthetic wordings (design 6.10), checked against the local index when it is present. The behavior is in edh-j-1-scenarios.test.ts and
 * edh-j-1-saga-scenarios.test.ts. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ1 from '../../../src/parser/templates/zz-cloud/edh-j-1.json';
import review from '../../m5/golden/cards/edh-j-1-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ1 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one or two
 * cards of the game, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhj1.commander.chooseColor.isChosen': ['Clara Oswald', 'Faceless One', 'The Prismatic Piper'],
  'eff.edhj1.firstCast.thisTurn.thenEffects': ["Medomai's Prophecy"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card in which an example is an ability of the right kind. */
const SPELL = new Set<string>([]);
const ACTIVATED = new Set<string>([]);
const parsedWith = (t: Template, text: string) => {
  if (SPELL.has(t.id)) return parseCard(card('Example Plan', 'Instant', text), OPTS).faces[0]!;
  if (ACTIVATED.has(t.id)) return parseCard(card('Example Relic', 'Artifact Creature — Golem', `{U}: ${text}`, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  return parseCard(card('Example Relic', 'Artifact Creature — Golem', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
};

describe('edh-j-1 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-1.json, path order: after edh-f-9) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-1.json');
    expect(files.indexOf('zz-cloud/edh-j-1.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are eff./sta./rid.edhj1.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta)\.edhj1\./);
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

describe('edh-j-1 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-j-1 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-1 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-j-1 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-1 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-j-1 parser, renderer and engine changes (one test each)', () => {
  const face = (text: string, type = 'Legendary Creature — Shapeshifter') => parseCard(card('Example Relic', type, text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  it('core/pregame.ts, types/state.ts, statics/mods.ts (CR 903.3): feature:pregame.chooseCommanderColor is registered; the sentence is full only with both halves, in this order', () => {
    expect(ENGINE_CAPABILITIES.has('feature:pregame.chooseCommanderColor')).toBe(true);
    expect(fullyAutomated(face('If ~ is your commander, choose a color before the game begins. ~ is the chosen color.'))).toBe(true);
    expect(fullyAutomated(face('If ~ is your commander, choose a color before the game begins.'))).toBe(false);
  });
  it('parser/parse.ts#faceChoices (CR 715.2, 607.2d): a name chosen by a chapter is read by a LATER chapter only', () => {
    const saga = (text: string) => parseCard(card('Example Saga', 'Enchantment — Saga', text), OPTS).faces[0]!;
    const later = 'I — Choose a card name.\nII — When you cast a spell with the chosen name for the first time this turn, draw a card.';
    const earlier = 'I — When you cast a spell with the chosen name for the first time this turn, draw a card.\nII — Choose a card name.';
    expect(fullyAutomated(saga(later))).toBe(true);
    expect(fullyAutomated(saga(earlier))).toBe(false);
  });
  it('parser/holes/event.ts#castSpell (CR 607.2d): "with the chosen name" is read for a card name, and still not for a color', () => {
    const art = (text: string) => parseCard(card('Example Relic', 'Artifact', `As ~ enters, choose a ${text}`), OPTS).faces[0]!;
    expect(fullyAutomated(art('card name.\n{T}: When you cast a spell with the chosen name for the first time this turn, you gain 1 life.'))).toBe(true);
    expect(fullyAutomated(art('color.\n{T}: When you cast a spell of the chosen color for the first time this turn, you gain 1 life.'))).toBe(false);
  });
  it('render/steps-lasting.ts (CR 603.7): the first-time wording is said only for a once-only delayed trigger on your first cast of the turn', () => {
    expect(fullyAutomated(face('{T}: When you cast a creature spell for the first time this turn, you gain 3 life.', 'Artifact Creature — Golem'))).toBe(true);
    expect(fullyAutomated(face('{T}: When you cast a creature spell for the second time this turn, you gain 3 life.', 'Artifact Creature — Golem'))).toBe(false);
  });
});
