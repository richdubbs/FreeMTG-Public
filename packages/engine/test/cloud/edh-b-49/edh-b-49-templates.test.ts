/**
 * Commander group B, round edh-b-49 (EDHREC ranks 10,001-30,000, the hard remainder): the template data of parser/templates/zz-cloud/edh-b-49.json (see the file) and the
 * round's parser and renderer changes, tested at the end of this file and in edh-b-49-scenarios.test.ts.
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
import edhB49 from '../../../src/parser/templates/zz-cloud/edh-b-49.json';
import review from '../../m5/golden/cards/edh-b-49-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB49 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhb49.bid.eachPlayer.forControl': ['Illicit Auction'],
  'eff.edhb49.bid.youAndSpellController.counterIfYouWin': ["Mages' Contest"],
  'eff.edhb49.bid.eachPlayer.anyNumber.draws': ["Pain's Reward"],
  'eff.edhb49.redistribute.lifeTotals': ['Reverse the Sands'],
  'eff.edhb49.choose.youThenOthers.notControlled.destroyOther': ['Fortunate Few'],
  'eff.edhb49.choose.eachDifferentPower': ['Celestial Judgment'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-49 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-49.json, path order: after edh-b-4, before edh-b-5) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-49.json');
    expect(files.indexOf('zz-cloud/edh-b-49.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-4.json'));
    expect(files.indexOf('zz-cloud/edh-b-49.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-5.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb49.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb49\./);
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

describe('edh-b-49 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-49 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-49 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-49 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-49 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

const level = (type: string, text: string): string => compileCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {})).automation.level;
const json = (type: string, text: string): string => JSON.stringify(parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!.abilities);
const RULES = 'In turn order, each player may top the high bid. The bidding ends if the high bid stands.';

describe('edh-b-49 the sentences of a bidding are one procedure (parser/lower/ability.ts#joinEdhB49, render/fold-edhb49.ts; CR 608.2d, 101.4)', () => {
  it('the bid step carries the bidders and the opening bid; the high bidder and the high bid are named for the steps after it', () => {
    const j = json('Sorcery', `Each player may bid life. You start the bidding with a bid of any number. ${RULES} The high bidder loses life equal to the high bid and draws two cards.`);
    expect(j).toContain('{"op":"bid","who":{"ref":"each","who":"player"},"start":"any","as":"bidder","amountAs":"bid"}');
    expect(j).toContain('{"op":"loseLife","who":{"ref":"bound","name":"bidder"},"amount":{"q":"var","name":"bid"}}');
    expect(json('Instant', `You and target spell's controller bid life. You start the bidding with a bid of 3. ${RULES} The high bidder loses life equal to the high bid. If you win the bidding, counter that spell.`)).toContain('"start":3');
    expect([...ENGINE_CAPABILITIES]).toEqual(expect.arrayContaining(['op:bid', 'op:redistributeLife', 'op:chooseObjects.eachDistinct']));
  });
  it('negative cases: a sentence of the procedure missing or changed, an opening bid of X, or another prize is not read', () => {
    expect(level('Sorcery', `Each player may bid life. You start the bidding with a bid of any number. ${RULES} The high bidder loses life equal to the high bid.`)).not.toBe('full');
    expect(level('Sorcery', 'Each player may bid life. You start the bidding with a bid of any number. In turn order, each player may top the high bid. The high bidder loses life equal to the high bid and draws two cards.')).not.toBe('full');
    expect(level('Sorcery', `Each player may bid life for control of target creature. You start the bidding with a bid of X. ${RULES} The high bidder loses life equal to the high bid and gains control of the creature.`)).not.toBe('full');
    expect(level('Sorcery', `Each player may bid life for control of target artifact. You start the bidding with a bid of 0. ${RULES} The high bidder loses life equal to the high bid and gains control of the creature.`)).not.toBe('full');
    expect(level('Sorcery', `Each opponent may bid life. You start the bidding with a bid of any number. ${RULES} The high bidder loses life equal to the high bid and draws two cards.`)).not.toBe('full');
  });
});

describe('edh-b-49 Fortunate Few\'s two sentences and the choice for each power (parser/lower/ability.ts, parser/lower/mentions.ts, effects/handlers/choose.ts; CR 608.2c, 608.2d)', () => {
  it('each other player chooses, from the player whose turn it is, among what that player does not control and nobody chose', () => {
    const j = json('Sorcery', "Choose an artifact you don't control, then each other player chooses an artifact they don't control that hasn't been chosen this way. Destroy all other artifacts.");
    expect(j).toContain('"startingWith":{"ref":"active"}');
    expect(j).toContain('"not":{"anyOf":[{"controller":{"ref":"iterating"}},{"is":{"ref":"bound","name":"chosen"}}]}');
    expect(j).toContain('"unchosen":true');
  });
  it('negative cases: without the second sentence, or with "Destroy all artifacts.", it is not that instruction', () => {
    expect(level('Sorcery', "Choose an artifact you don't control, then each other player chooses an artifact they don't control that hasn't been chosen this way.")).not.toBe('full');
    expect(json('Sorcery', "Choose an artifact you don't control, then each other player chooses an artifact they don't control that hasn't been chosen this way. Destroy all artifacts.")).not.toContain('"ref":"union"');
  });
  it('one creature for each different power is a group: "each creature not chosen this way" reads it', () => {
    const j = json('Sorcery', 'For each different power among creatures on the battlefield, choose a creature with that power. Exile each creature not chosen this way.');
    expect(j).toContain('"eachDistinct":"power"');
    expect(j).toContain('"not":{"is":{"ref":"bound","name":"chosen"}}');
    expect(level('Sorcery', 'For each different power among creatures on the battlefield, choose a creature with that power. Destroy that creature.')).not.toBe('full');
  });
});
