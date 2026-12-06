/**
 * Commander worker 19, round edh-j-390: the template data of parser/templates/zz-cloud/edh-j-390.json (see the file) and the round's parser, lowering and renderer changes, tested at the end of
 * this file and in edh-j-390-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ390 from '../../../src/parser/templates/zz-cloud/edh-j-390.json';
import review from '../../m5/golden/cards/edh-j-390-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ390 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'eff.edhj390.searchLibraryGraveyard.differentNames.opponentChooses.shuffleRestBattlefield': ['Ecological Appreciation'],
  'eff.edhj390.mayHaveTargetPlayerOtherThanItsController.copyToken.thenDrawIfOpponent': ['Lucy MacLean, Positively Armed'],
  'eff.edhj390.chooseCardPerKeyword.oneBattlefieldOthersHandRestGraveyard': ['Selective Adaptation'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) :
  text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text, { mana_cost: '{X}{2}{G}' }), OPTS).faces[0]!;

describe('edh-j-390 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-390.json, path order: after edh-j-38, before edh-j-4) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-390.json');
    expect(files.indexOf('zz-cloud/edh-j-390.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-38.json'));
    expect(files.indexOf('zz-cloud/edh-j-390.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-4.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj390.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhj390\./);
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

describe('edh-j-390 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bmore\b/, 'fewer'], [/\bup to\b/, 'at least'], [/\bexile\b/, 'sacrifice'], [/\bcan't\b/, 'can'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-390 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-390 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-j-390 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-390 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
// ---- the round's parser, lowering and renderer changes ----------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : type === 'Sorcery' ? { mana_cost: '{X}{2}{G}' } : {}), OPTS).faces[0]!;
const PLAN = (a: string, b: string, c: string): string => `${a} ${b} ${c}`;
const SEARCH = 'Search your library and graveyard for up to four creature cards with different names that each have mana value X or less and reveal them.';

describe('edh-j-390 parser/lower/join-edhj390.ts + render/fold-edhj390.ts: three sentences about the cards a search found (CR 701.23a, 608.2d)', () => {
  it('joins exactly the search, the opponent\'s choice and the shuffle with the rest put onto the battlefield', () => {
    const f = face('Sorcery', PLAN(SEARCH, 'An opponent chooses two of those cards.', 'Shuffle the chosen cards into your library and put the rest onto the battlefield.'));
    expect(fullyAutomated(f)).toBe(true);
    expect(f.templatesUsed).toContain('eff.edhj390.searchLibraryGraveyard.differentNames.opponentChooses.shuffleRestBattlefield');
  });
  it('another chooser, another destination or a sentence between them is not joined (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', PLAN(SEARCH, 'You choose two of those cards.', 'Shuffle the chosen cards into your library and put the rest onto the battlefield.')))).toBe(false);
    expect(fullyAutomated(face('Sorcery', PLAN(SEARCH, 'An opponent chooses two of those cards.', 'Shuffle the chosen cards into your library and put the rest into your hand.')))).toBe(false);
    expect(fullyAutomated(face('Sorcery', PLAN(SEARCH, 'Draw a card. An opponent chooses two of those cards.', 'Shuffle the chosen cards into your library and put the rest onto the battlefield.')))).toBe(false);
  });
});

describe('edh-j-390 render/refs.ts + render/fold-edhj390.ts: "target player other than its controller" (CR 115.1, 608.2b)', () => {
  const lucy = (draw: string): string => `Whenever a token enters, you may have target player other than its controller create a token that's a copy of it, then you draw ${draw} if an opponent created a token this way.`;
  it('the target player is not the controller of the entering token', () => {
    const f = face('Creature — Human', lucy('a card'));
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"otherThan":{"ref":"controllerOf","object":{"ref":"event","role":"subject"}}');
  });
  it('another number of cards, or any target player, is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Human', lucy('two cards')))).toBe(false);
    expect(fullyAutomated(face('Creature — Human', lucy('a card').replace(' other than its controller', '')))).toBe(false);
  });
});

describe('edh-j-390 chooseObjects.eachKeyword (effects/handlers/choose.ts, parser/lower/join-edhj390.ts, render/fold.ts; CR 608.2d)', () => {
  const adapt = (list: string, last: string): string => `Reveal the top six cards of your library. Choose from among them a card with flying, a card with first strike, and so on for ${list}. ${last}`;
  const LIST = 'double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance';
  const LAST = 'Put one of the chosen cards onto the battlefield, the other chosen cards into your hand, and the rest into your graveyard.';
  it('the twelve keywords in that order and the three destinations are read', () => expect(fullyAutomated(face('Sorcery', adapt(LIST, LAST)))).toBe(true));
  it('a shorter list, another order or another destination is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', adapt('deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance', LAST)))).toBe(false);
    expect(fullyAutomated(face('Sorcery', adapt('haste, deathtouch, double strike, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance', LAST)))).toBe(false);
    expect(fullyAutomated(face('Sorcery', adapt(LIST, 'Put one of the chosen cards onto the battlefield, the other chosen cards into your hand, and the rest on the bottom of your library.')))).toBe(false);
  });
});
