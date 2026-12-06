/**
 * Commander group B, part 2, round edh-b-16 (the hard remainder of the EDHREC top 30,000): the template data of parser/templates/zz-cloud/edh-b-16.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-b-16-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB16 from '../../../src/parser/templates/zz-cloud/edh-b-16.json';
import ownReview from '../../m5/golden/cards/edh-b-16-review.json';
import stdFinReview from '../../m5/golden/cards/cloud-std-fin-review.json'; // Vanish into Memory keeps its one golden entry there (updated by this round, guide section 6)

const review = [...(ownReview as { card: string; verified: string; expect?: string }[]), ...(stdFinReview as { card: string; verified: string; expect?: string }[]).filter((g) => g.card === 'Vanish into Memory')];
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB16 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'eff.edhb16.maxhand.your.reduced.restofgame': ['Inspired Idea'],
  'eff.edhb16.discard.equal.you': ['Vanish into Memory'],
  'cm.edhb16.payToCast.asLongAs': ['Asmoranomardicadaistinaculdacar'],
  'eff.edhb16.draw.ifNoHandAtTurnStart.elseDamage': ['Mindstorm Crown'],
  'sta.edhb16.group.has.loyaltyOfSelf': ['Kasmina, Enigma Sage'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-16 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-16.json, path order: after edh-b-14, before edh-b-2) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-16.json');
    expect(files.indexOf('zz-cloud/edh-b-16.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-14.json'));
    expect(files.indexOf('zz-cloud/edh-b-16.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-2.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb16.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb16\./);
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

describe('edh-b-16 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-16 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-16 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-16 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-16 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, lowering, engine and renderer changes ---------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string, extra: Record<string, string> = {}) => parseCard(card('Test Card', type, text, { ...(/Creature/.test(type) ? { power: '2', toughness: '2' } : {}), ...extra }), OPTS).faces[0]!;

describe('edh-b-16 lowering: a target an earlier sentence moved, named after the delayed trigger\'s own return of it, is the returned object (parser/lower/delay-tail.ts#rebaseMovedInDelay; CR 603.7c, 400.7, 608.2c)', () => {
  it('"If you do, discard cards equal to that creature\'s toughness" reads the object the delayed move put onto the battlefield, and the draw before the delay keeps the target', () => {
    const f = face('Instant', "Exile target creature. You draw cards equal to that creature's power. At the beginning of your next upkeep, return that card to the battlefield under its owner's control. If you do, discard cards equal to that creature's toughness.");
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"count":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}}');
    expect(s).toContain('"to":{"zone":"battlefield","controller":"owner"},"as":"did"},{"op":"if","cond":{"cond":"did","step":"did"},"then":[{"op":"discard","who":{"ref":"you"},"count":{"q":"stat","stat":"toughness","of":{"ref":"bound","name":"did"}}}]}');
  });
  it('a target the delayed trigger does not return itself is not re-read (the negative case: the lint still refuses the moved target)', () => {
    const f = face('Instant', "Exile target creature. At the beginning of your next upkeep, draw a card. If you do, discard cards equal to that creature's toughness.");
    expect(JSON.stringify(f.abilities)).not.toContain('"name":"did"');
    expect(JSON.stringify(f.abilities)).not.toContain('"name":"returned"');
  });
});

describe('edh-b-16 parser: "<type> that was activated this turn or <description>" (parser/holes/filter.ts#orPhrases; CR 602.2, 606.1, 115.1)', () => {
  it('the clause is the first noun\'s only: a planeswalker activated this turn, or a tapped creature', () => {
    const f = face('Instant', 'Exile target planeswalker that was activated this turn or tapped creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"filter":{"anyOf":[{"types":["Planeswalker"],"activatedThisTurn":true},{"tapped":true,"types":["Creature"]}]}');
  });
  it('alone, "that was activated this turn" is a filter of the one description', () => {
    const f = face('Instant', 'Exile target artifact that was activated this turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"filter":{"types":["Artifact"],"activatedThisTurn":true}');
  });
  it('near misses are not read: a clause that is no fact of this turn before "or", a second half followed by its own clause or by "card" (the negative cases)', () => {
    expect(fullyAutomated(face('Instant', 'Exile target planeswalker that was activated last turn or tapped creature.'))).toBe(false);
    expect(fullyAutomated(face('Instant', 'Exile target planeswalker that was activated this turn or creature that attacked this turn.'))).toBe(false);
    expect(JSON.stringify(face('Instant', 'Exile target planeswalker that was activated this turn or creature card.').abilities)).not.toContain('"activatedThisTurn":true},{"types":["Creature"]}');
  });
});

describe('edh-b-16 parser and renderer: the hand as the turn began (parser/lower/join-edhb16.ts, render/cond.ts; CR 402.1, 500.1)', () => {
  it('the two sentences are one instruction: a guarded draw and its counterpart', () => {
    const f = face('Artifact', 'At the beginning of your upkeep, draw a card if you had no cards in hand at the beginning of this turn. If you had a card in hand, ~ deals 1 damage to you.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"guard":{"cond":"compare","left":{"q":"zoneSize","zone":"hand","of":{"ref":"you"},"atTurnStart":true},"op":"==","right":0}');
    expect(s).toContain('{"op":"if","cond":{"cond":"compare","left":{"q":"zoneSize","zone":"hand","of":{"ref":"you"},"atTurnStart":true},"op":">=","right":1},"then":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"you"},"amount":1}]}');
    expect(s).not.toContain('interveningIf'); // ruling 2004-12-01: no intervening "if"
  });
  it('either sentence alone, or the second after another first sentence, is not read (the negative cases: "had" names a moment only the first sentence says)', () => {
    expect(fullyAutomated(face('Artifact', 'At the beginning of your upkeep, draw a card if you had no cards in hand at the beginning of this turn.'))).toBe(false);
    expect(fullyAutomated(face('Artifact', 'At the beginning of your upkeep, if you had a card in hand, ~ deals 1 damage to you.'))).toBe(false);
    expect(fullyAutomated(face('Artifact', 'At the beginning of your upkeep, draw a card. If you had a card in hand, ~ deals 1 damage to you.'))).toBe(false);
  });
});

describe('edh-b-16 renderer: "as long as C, you may pay M to cast ~" (render/stat.ts#alternativeCost; CR 118.9)', () => {
  it('only a mana payment has the wording: another cost under "as long as ... to cast" is not read (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Human', 'As long as you control a Forest, you may pay {G} to cast ~.'))).toBe(true);
    expect(fullyAutomated(face('Creature — Human', 'As long as you control a Forest, you may sacrifice a creature to cast ~.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Human', 'As long as you control a Forest, you may pay {G} to cast target creature.'))).toBe(false);
  });
});

describe('edh-b-16 static: a group has the loyalty abilities of the object itself (render/mods.ts; CR 606.1, 613.1f)', () => {
  it('the group is the affected set and the source is the object whose abilities are gained', () => {
    const f = face('Legendary Planeswalker — Tester', 'Each other planeswalker you control has the loyalty abilities of ~.\n+1: You gain 1 life.', { loyalty: '3' });
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities[0])).toContain('"affects":{"ref":"each","filter":{"other":true,"types":["Planeswalker"],"controller":"you"}},"mods":[{"layer":6,"addActivatedOf":{"ref":"self"},"loyaltyOnly":true}]');
  });
  it('"the activated abilities of ~" for a group is not this reading (the negative case)', () => {
    expect(fullyAutomated(face('Legendary Planeswalker — Tester', 'Each other planeswalker you control has the activated abilities of ~.', { loyalty: '3' }))).toBe(false);
  });
});

describe('edh-b-16 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});

describe('edh-b-16 parser: "any number of target players other than that player" (parser/holes/player.ts#targetPlayers, render/refs.ts; CR 115.1, 601.2c, 608.2b)', () => {
  const AURA = (text: string) => parseCard(card('Test Card', 'Enchantment — Aura Curse', `Enchant player\n${text}`), OPTS).faces[0]!;
  it('the targets exclude the player of the trigger\'s event, and "that player" after them is still that one player', () => {
    const f = AURA("At the beginning of enchanted player's upkeep, any number of target players other than that player each draw cards equal to the number of Curses attached to that player.");
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"players":{"who":"any","otherThan":{"ref":"event","role":"player"}}');
    expect(s).toContain('"count":{"q":"count","of":{"ref":"each","filter":{"subtypes":["Curse"],"attachedToPlayer":{"ref":"event","role":"player"}}}}');
  });
  it('with no player for "that player" to name, or one target only, the phrase is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', 'Any number of target players other than that player each draw two cards.'))).toBe(false);
    expect(fullyAutomated(AURA("At the beginning of enchanted player's upkeep, target player other than that player draws two cards."))).toBe(false);
    expect(fullyAutomated(AURA("At the beginning of enchanted player's upkeep, any number of target opponents other than that player each draw two cards."))).toBe(false);
  });
});

describe('edh-b-16 parser and renderer: "an Island or blue permanent" (parser/holes/filter.ts#orPhrases, render/np.ts#buildAnyOf; CR 205.3i, 105.1, 110.1)', () => {
  it('one subtype or one color, the word "permanent" once: either kind of permanent', () => {
    const f = face('Enchantment', 'Whenever a player puts a Forest or green permanent onto the battlefield, that player sacrifices a Forest or green permanent of their choice.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"subject":{"anyOf":[{"subtypes":["Forest"]},{"colors":["G"]}]}');
    expect(s).toContain('"op":"sacrificeChoice","who":{"ref":"event","role":"player"},"filter":{"anyOf":[{"subtypes":["Forest"]},{"colors":["G"]}]},"count":1');
  });
  it('a second half that is no color of permanent is not this reading (the negative cases)', () => {
    expect(JSON.stringify(face('Enchantment', 'Whenever a player puts a Forest or green creature onto the battlefield, that player sacrifices a land of their choice.').abilities)).not.toContain('{"anyOf":[{"subtypes":["Forest"]},{"colors":["G"]}]}');
    expect(JSON.stringify(face('Enchantment', 'Whenever a player puts a Forest or legendary permanent onto the battlefield, that player sacrifices a land of their choice.').abilities)).not.toContain('"colors"');
  });
});

describe('edh-b-16 renderer: the subtype-or-color wording leaves other heads as they were (render/np.ts#buildAnyOf; found by the whole-index comparison)', () => {
  it('"Discard a Mountain card or a red card" (a card in a hand, the same filter shape) is still read and said as before', () => {
    const f = face('Artifact', '{1}, {T}, Discard a Forest card or a green card: Draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"filter":{"anyOf":[{"subtypes":["Forest"]},{"colors":["G"]}]}');
  });
});
