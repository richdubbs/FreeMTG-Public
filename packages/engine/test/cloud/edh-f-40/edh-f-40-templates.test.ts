/**
 * Commander group F, round edh-f-40: the template data of parser/templates/zz-cloud/edh-f-40.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-f-40-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF40 from '../../../src/parser/templates/zz-cloud/edh-f-40.json';
import review from '../../m5/golden/cards/edh-f-40-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF40 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf40.return.rest.ownersHand': ["Barrin's Spite"],
  'eff.edhf40.theirController.choosesAndSacrificesOneOf': ["Barrin's Spite"],
  'eff.edhf40.opponentChoosesOne.thatToHand.otherToBattlefield.hasteExile': ['Wake to Slaughter'],
  'eff.edhf40.putOnTop.theirLibrary.anyOrder.thatPlayerDrawsNextUpkeep': ['Lodestone Bauble'],
  'eff.edhf40.ifCond.returnThose.otherwiseOpponentChoosesTwo.restToHand': ['Deliver Unto Evil'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || t.kind === 'ability' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-40 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-40.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-40.json');
    expect(files.indexOf('zz-cloud/edh-f-40.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-40.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf40.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|kw)\.edhf40\./);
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

describe('edh-f-40 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-40 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-40 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-f-40 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-40 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes --------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);


describe('edh-f-40 "from a player\'s graveyard" (parser/holes/object.ts, render/np.ts; CR 115.1, 404.1)', () => {
  it('is "from a single graveyard": several target cards of ONE player\'s graveyard', () => {
    const a = jsonKey(face('Sorcery', 'Exile up to three target cards from a player\'s graveyard.').abilities);
    expect(a).toBe(jsonKey(face('Sorcery', 'Exile up to three target cards from a single graveyard.').abilities));
    expect(json('Sorcery', 'Exile up to three target cards from a player\'s graveyard.')).toContain('"zone":"graveyard"},"sameOwner":true');
  });
  it('negative: one target card keeps its own readings (no "sameOwner"); "from a player\'s hand" is not read', () => {
    expect(json('Sorcery', 'Exile target card from a graveyard.')).not.toContain('sameOwner');
    expect(fullyAutomated(face('Sorcery', 'Exile up to three target cards from a player\'s hand.'))).toBe(false);
  });
});

describe('edh-f-40 the folds refuse other shapes (render/fold-edhf40.ts)', () => {
  it('Barrin\'s Spite\'s wording needs two targets of one controller; Lodestone Bauble\'s needs cards of one graveyard with no owner named', () => {
    for (const t of ['Choose two target creatures. Their controller chooses and sacrifices one of them. Return the other to its owner\'s hand.',
      'Choose three target creatures controlled by the same player. Their controller chooses and sacrifices one of them. Return the other to its owner\'s hand.']) {
      expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
    for (const t of ['{T}: Put up to four target basic land cards from your graveyard on top of their library in any order. That player draws a card at the beginning of the next turn\'s upkeep.',
      '{T}: Put target basic land card from a graveyard on top of their library in any order. That player draws a card at the beginning of the next turn\'s upkeep.']) {
      expect(fullyAutomated(face('Artifact', t)), t).toBe(false);
    }
  });
  it('Wake to Slaughter\'s wording needs up to two target cards of your own graveyard', () => {
    const tail = 'An opponent chooses one of them. Return that card to your hand. Return the other to the battlefield under your control. It gains haste. Exile it at the beginning of the next end step.';
    for (const t of [`Choose up to three target creature cards in your graveyard. ${tail}`, `Choose up to two target creature cards in an opponent's graveyard. ${tail}`, `Choose up to two target creatures you control. ${tail}`]) {
      expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
  });
});

describe('edh-f-40 "that creature" right after one creature card was put from a hand onto the battlefield (parser/lower/anaphora.ts PUT_FROM_HAND_FOCUS, render/refs.ts; CR 608.2c, 400.7)', () => {
  const FIRST = 'Return target creature card from your graveyard to the battlefield. That creature gains haste.';
  it('is that permanent, whatever other creature an earlier sentence named', () => {
    const j = json('Instant', `${FIRST} You may put a creature card from your hand onto the battlefield. That creature gains haste.`);
    expect(j).toContain('"affects":{"ref":"bound","name":"put"}');
  });
  it('negative: two targeted creatures are still two candidates (manual); a land card put from the hand is not "that creature"', () => {
    expect(fullyAutomated(face('Instant', 'Destroy target creature. Tap target creature. That creature gains haste.'))).toBe(false);
    expect(fullyAutomated(face('Instant', 'Tap target creature. You may put an artifact or creature card from your hand onto the battlefield. That creature gains haste.'))).toBe(false); // (review) the card put may be no creature
    // a land card put from the hand is no creature: "that creature" is still the first one
    const land = json('Instant', `${FIRST} You may put a land card from your hand onto the battlefield. That creature gains flying.`);
    expect(land).not.toContain('"affects":{"ref":"bound","name":"put"}');
  });
});
