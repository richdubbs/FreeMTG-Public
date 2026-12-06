/**
 * Commander group E, part K=1, round edh-k-26 (EDHREC top 30,000 leftovers): the template data of parser/templates/zz-cloud/edh-k-26.json (see the file) and the round's parser, lowering, engine and renderer
 * changes, tested at the end of this file and in edh-k-26-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhK26 from '../../../src/parser/templates/zz-cloud/edh-k-26.json';
import review from '../../m5/golden/cards/edh-k-26-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhK26 as Template[];
const MECH_COUNT = 1;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhk26.player.guessesManaValueGreater': ['The Seventh Doctor'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Enchantment Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Enchantment', text), OPTS).faces[0]!;

describe('edh-k-26 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-k-26.json, path order: after edh-k-24.json, before edh-k-28.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-k-26.json');
    expect(files.indexOf('zz-cloud/edh-k-26.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-k-24.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 26; ids are *.edhk26.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhk26\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(26);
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

describe('edh-k-26 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\btwo\b/, 'three'], [/\bthree\b/, 'four'], [/\bbottom\b/, 'top'], [/\bgraveyard\b/, 'hand'], [/\bhand\b/, 'graveyard'], [/\bscrying\b/, 'surveilling'], [/\bopponent\b/, 'player'], [/\bcolor\b/, 'type']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-k-26 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

/** Does word `i` of the example lie in an ability word, the label before " — " at the start of its line (CR 207.2c)? */
function inLabel(text: string, words: readonly string[], i: number): boolean {
  const at = words.slice(0, i).join(' ').length + (i > 0 ? 1 : 0);
  const lineStart = text.lastIndexOf('\n', at) + 1;
  const dash = text.indexOf(' — ', lineStart);
  const lineEnd = text.indexOf('\n', lineStart);
  return dash >= 0 && (lineEnd < 0 || dash < lineEnd) && at < dash;
}

describe('edh-k-26 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b: a counter with a name no rule defines is allowed)
          if (inLabel(e.text, words, i)) return; // an ability word ("Quiet Hoard — ...") is a label the parser ignores (CR 207.2c): no word of the ability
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

describe.skipIf(index === null)('edh-k-26 design 6.10 (local index): synthetic examples', () => {
  it('no edh-k-26 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-k-26 parser, lowering, focus and render', () => {
  const creat = (text: string) => parseCard(card('Example Doctor', 'Legendary Creature — Time Lord', text, { power: '3', toughness: '3' }), OPTS).faces[0]!;
  const T = 'Whenever ~ attacks, choose a card in your hand. Defending player guesses whether that card\'s mana value is greater than the number of artifacts you control. If they guessed wrong, you may cast it without paying its mana cost. If you don\'t cast a spell this way, investigate.';
  it('is fully automated, and a quantity (the number of artifacts) is read as the amount; a fixed number is the older shape and still parses', () => {
    expect(fullyAutomated(creat(T))).toBe(true);
    expect(fullyAutomated(creat(T.replace('the number of artifacts you control', '3')))).toBe(true);
  });
  it('"they guessed wrong" is the guess right before it (did, not), "they guessed right" the same guess done; the guesser must not be you, and an instruction between them leaves it manual', () => {
    const wrong = creat(T).abilities[0] as unknown as { effect: { steps: { op: string; cond?: { cond: string; not?: boolean } }[] } };
    const ifs = wrong.effect.steps.filter((x) => x.op === 'if');
    expect(ifs[0]!.cond).toMatchObject({ cond: 'did', not: true });
    expect(fullyAutomated(creat(T.replace('they guessed wrong', 'they guessed right')))).toBe(true);
    expect(fullyAutomated(creat(T.replace('Defending player guesses', 'You guess').replace('they guessed wrong', 'you guessed wrong')))).toBe(false);
    expect(fullyAutomated(creat(T.replace('Defending player guesses whether that card\'s mana value is greater than the number of artifacts you control. ', 'Draw a card. ')))).toBe(false);
  });
  it('"If you don\'t cast a spell this way" reads the optional cast right before it and nothing else; with no cast before it stays manual', () => {
    expect(fullyAutomated(creat(T.replace('you may cast it without paying its mana cost', 'draw a card')))).toBe(false);
  });
  it('a guesser who is not exactly one other player (each opponent, each player) stays manual', () => {
    expect(fullyAutomated(creat(T.replace('Defending player guesses', 'Each opponent guesses')))).toBe(false);
    expect(fullyAutomated(creat(T.replace('Defending player guesses', 'Each player guesses')))).toBe(false);
  });
  it('a wording of a different question is never read as this guess (less than, another statistic, no question)', () => {
    expect(fullyAutomated(creat(T.replace('greater than', 'less than')))).toBe(false);
    expect(fullyAutomated(creat(T.replace('mana value', 'power')))).toBe(false);
  });

  const tome = (text: string) => parseCard(card('Example Tome', 'Legendary Artifact — Book', text), OPTS).faces[0]!;
  const B = '{T}, Exile ~ and artifacts you control named Example Gaze and Example Grip: Create Example Lich, a legendary 8/8 black Zombie God creature token with indestructible and all triggered abilities of the exiled cards.';
  it('Book: "Exile ~ and artifacts you control named A and B" is the source and one artifact of each name; the token has the cost\'s triggered abilities', () => {
    const f = tome(B);
    expect(fullyAutomated(f)).toBe(true);
    const a = f.abilities[0] as unknown as { cost: { other: { kind: string; self?: boolean; filter?: { name?: string; controller?: string } }[] }; effect: { steps: { token: { triggeredOf: unknown; name: string } }[] } };
    expect(a.cost.other.map((p) => p.self === true ? 'self' : p.filter?.name)).toEqual(['self', 'Example Gaze', 'Example Grip']);
    expect(a.cost.other.slice(1).every((p) => p.filter?.controller === 'you')).toBe(true);
    expect(a.effect.steps[0]!.token.triggeredOf).toEqual({ ref: 'union', of: [{ ref: 'costExiled' }, { ref: 'costExiled', self: true }] });
  });
  it('Book: near misses stay manual (one name, other nouns, other abilities of the exiled cards, no cost to exile, other token wording)', () => {
    expect(fullyAutomated(tome(B.replace('artifacts you control named Example Gaze and Example Grip', 'artifacts you control named Example Gaze')))).toBe(false);
    expect(fullyAutomated(tome(B.replace('artifacts you control named Example Gaze and Example Grip', 'artifacts named Example Gaze and Example Grip')))).toBe(false);
    expect(fullyAutomated(tome(B.replace('artifacts you control named Example Gaze and Example Grip', 'artifacts you control named Example Gaze and Example Gaze')))).toBe(false);
    expect(fullyAutomated(tome(B.replace('all triggered abilities', 'all activated abilities')))).toBe(false);
    expect(fullyAutomated(tome(B.replace('all triggered abilities', 'all abilities')))).toBe(false);
    expect(fullyAutomated(tome(B.replace('Exile ~ and artifacts you control named Example Gaze and Example Grip', 'Sacrifice ~')))).toBe(false); // nothing was exiled to pay
    expect(fullyAutomated(tome('When ~ enters, create Example Lich, a legendary 8/8 black Zombie God creature token with indestructible and all triggered abilities of the exiled cards.'))).toBe(false);
  });
});

