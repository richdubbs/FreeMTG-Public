/**
 * Commander group F, round edh-f-26: the template data of parser/templates/zz-cloud/edh-f-26.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-f-26-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF26 from '../../../src/parser/templates/zz-cloud/edh-f-26.json';
import review from '../../m5/golden/cards/edh-f-26-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF26 as Template[];
const MECH_COUNT = 7;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf26.search.byManaValue.threeTwoOne.shuffle': ["Firemind's Foresight"],
  'eff.edhf26.discardHand.drawThatMany.chooseDiscardedByManaValue.return': ['Queen Kayla bin-Kroog'],
  'eff.edhf26.chooseUpToKicked.creaturesPlaneswalkers.phaseOut': ['Temporal Firestorm'],
  'eff.edhf26.lookTop.revealUpToTwoCreatures.manaValueConvokers.hand.shuffle': ['Knight-Errant of Eos'],
  'eff.edhf26.eachOpponent.returnsGreatestManaValueNonland.thenDiscards': ['Discovery // Dispersal'],
  'eff.edhf26.eachPlayer.sacrificesGreatestManaValueCreature.unlessPaysItsManaCost': ['Tariff'],
  'eff.edhf26.exileTopThrice.repeatWhileLastNonland.tokensPerNonland': ['Rally the Horde'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-f-26 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-26.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-26.json');
    expect(files.indexOf('zz-cloud/edh-f-26.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-26.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf26.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhf26\./);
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

describe('edh-f-26 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-26 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-26 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-f-26: the lowering change (lower/join-edhf26.ts): each run of sentences is joined only in exactly its shape', () => {
  it("Firemind's Foresight (CR 701.23a, 608.2c): three searches by mana value, then one shuffle; other card types or values are not this program", () => {
    const ok = compiled('Sorcery', 'Search your library for an instant card with mana value 3, reveal it, and put it into your hand. Then repeat this process for instant cards with mana values 2 and 1. Then shuffle.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    for (const mv of [3, 2, 1]) expect(json).toContain(`"filter":{"types":["Instant"],"manaValue":{"op":"==","value":${mv}}},"max":1,"reveal":true`);
    expect(json.split('"op":"shuffle"').length).toBe(2);
    expect(fullyAutomated(compiled('Sorcery', 'Search your library for an instant card with mana value 3, reveal it, and put it into your hand. Then repeat this process for instant cards with mana values 4 and 5. Then shuffle.'))).toBe(false);
  });
  it('Queen Kayla bin-Kroog (CR 701.9a, 608.2c): the choices are among the cards discarded this way that are in the graveyard; "return those cards to your hand" is not this program', () => {
    const ok = compiled('Artifact', '{4}, {T}: Discard all the cards in your hand, then draw that many cards. You may choose an artifact or creature card with mana value 1 you discarded this way, then do the same for artifact or creature cards with mana values 2 and 3. Return those cards to the battlefield. Activate only as a sorcery.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"from":{"ref":"each","filter":{"is":{"ref":"bound","name":"discarded"},"zone":"graveyard","types":["Artifact","Creature"],"manaValue":{"op":"==","value":2}}},"min":0,"max":1');
    expect(fullyAutomated(compiled('Artifact', '{4}, {T}: Discard all the cards in your hand, then draw that many cards. You may choose an artifact or creature card with mana value 1 you discarded this way, then do the same for artifact or creature cards with mana values 2 and 3. Return those cards to your hand.'))).toBe(false);
  });
  it('Temporal Firestorm (CR 702.33d, 702.26a): chosen, not targeted, up to the number of kicks; the damage sentence after it stays its own instruction', () => {
    const ok = compiled('Sorcery', 'Kicker {9}{W}\nChoose up to X creatures and/or planeswalkers you control, where X is the number of times ~ was kicked. Those permanents phase out. ~ deals 3 damage to each creature.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"min":0,"max":{"q":"kickCount"},"as":"sheltered"},{"op":"phaseOut","what":{"ref":"bound","name":"sheltered"}},{"op":"damage"');
    expect(json).toContain('"targets":[]');
    expect(fullyAutomated(compiled('Sorcery', 'Kicker {9}{W}\nChoose up to X creatures and/or planeswalkers an opponent controls, where X is the number of times ~ was kicked. Those permanents phase out.'))).toBe(false);
  });
  it('Knight-Errant of Eos (CR 702.51a): the bound is the number of creatures that convoked it; "mana value X or less" with another X is not this program', () => {
    const ok = compiled('Creature — Knight', 'Convoke\nWhen ~ enters, look at the top five cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is the number of creatures that convoked ~. Put the revealed cards into your hand, then shuffle.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"manaValue":{"op":"<=","value":{"q":"count","of":{"ref":"convokers"}}}');
    expect(fullyAutomated(compiled('Creature — Knight', 'Convoke\nWhen ~ enters, look at the top five cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is the number of creatures you control. Put the revealed cards into your hand, then shuffle.'))).toBe(false);
  });
  it('Dispersal and Tariff (CR 202.3, 101.4): each player chooses among their own permanents tied for the greatest mana value; "least mana value" is not these programs', () => {
    const d = compiled('Instant', "Each opponent returns a nonland permanent they control with the greatest mana value among permanents they control to its owner's hand, then discards a card.");
    expect(fullyAutomated(d)).toBe(true);
    expect(JSON.stringify(d.abilities)).toContain('"perPlayer":{"ref":"each","who":"opponent"}');
    const t = compiled('Sorcery', "Each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. If two or more creatures a player controls are tied for greatest, that player chooses one.");
    expect(fullyAutomated(t)).toBe(true);
    expect(JSON.stringify(t.abilities)).toContain('"else":[{"op":"sacrifice","what":{"ref":"each","filter":{"is":{"ref":"bound","name":"taxed"},"controller":{"ref":"iterating"}}},"byControllers":true}]');
    expect(fullyAutomated(compiled('Instant', "Each opponent returns a nonland permanent they control with the least mana value among permanents they control to its owner's hand, then discards a card."))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', "Each player sacrifices the creature they control with the least mana value unless they pay that creature's mana cost. If two or more creatures a player controls are tied for least, that player chooses one."))).toBe(false);
  });
  it('Rally the Horde (CR 608.2c): exactly three exiles are the process; two exiles before the repeat are not this program', () => {
    const ok = compiled('Sorcery', "Exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a land card, repeat this process. Create a 2/2 green Bear creature token for each nonland card exiled this way.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"process":true,"until":{"cond":"matches","object":{"ref":"bound","name":"rallyThird"},"filter":{"types":["Land"]}},"gather":{"as":"rallied","of":"rallyRun"}');
    expect(fullyAutomated(compiled('Sorcery', "Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a land card, repeat this process. Create a 2/2 green Bear creature token for each nonland card exiled this way."))).toBe(false);
    // a sentence before the three exiles would be part of "this process" too: never joined then (review)
    for (const lead of ['Exile the top card of your library. ', 'Mill two cards. ', 'Each opponent loses 1 life. ']) {
      expect(fullyAutomated(compiled('Sorcery', `${lead}Exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a land card, repeat this process. Create a 2/2 green Bear creature token for each nonland card exiled this way.`)), lead).toBe(false);
    }
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-f-26 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-26 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
