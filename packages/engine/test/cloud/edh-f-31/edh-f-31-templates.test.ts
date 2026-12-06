/**
 * Commander group F, round edh-f-31: the template data of parser/templates/zz-cloud/edh-f-31.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-f-31-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF31 from '../../../src/parser/templates/zz-cloud/edh-f-31.json';
import review from '../../m5/golden/cards/edh-f-31-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF31 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf31.youSearch.anyCard.hand.shuffle': ['Library of Lat-Nam'],
  'eff.edhf31.shufflePermanents.revealThatMany.permanentsThenAuras.restBottom': ['Glimpse of Tomorrow'],
  'eff.edhf31.searchBasicLandTypeLands.tapped.lookDomain.upToOneTop.restBottom': ["Slimefoot's Survey"],
  'eff.edhf31.mayLookTop.mayPutCreatureSharingTypeWithEnchanted.restBottom': ['Call to the Kindred'],
  'eff.edhf31.youAndTargetPlayer.exchangeGreatestManaValue.creaturesThenArtifacts': ['Juxtapose'],
  'eff.edhf31.revealUntilCreature.baseTwiceItsPowerToughness.untilYourNextTurn.revealedBottom': ['Amplifire'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-f-31 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-31.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-31.json');
    expect(files.indexOf('zz-cloud/edh-f-31.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-31.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf31.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhf31\./);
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

describe('edh-f-31 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-31 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-31 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-f-31: the parser changes (lower/ability.ts modal header, lower/join-edhf31.ts) and the renderer change (steps-cards.ts "you search")', () => {
  it('"An opponent chooses one --" (CR 700.2e): the modes carry the chooser; other players in the header are not read', () => {
    const ok = compiled('Sorcery', "An opponent chooses one —\n• You draw two cards.\n• You search your library for a card, put that card into your hand, then shuffle.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"chooser":{"ref":"anOpponent"}');
    const plainModes = compiled('Sorcery', "Choose one —\n• You draw two cards.\n• You search your library for a card, put that card into your hand, then shuffle.");
    expect(fullyAutomated(plainModes)).toBe(true);
    expect(JSON.stringify(plainModes.abilities)).not.toContain('"chooser"');
    for (const head of ['Each opponent chooses one —', 'Target opponent chooses one —', 'An opponent chooses two —', 'A player chooses one —']) {
      expect(fullyAutomated(compiled('Sorcery', `${head}\n• You draw two cards.\n• You search your library for a card, put that card into your hand, then shuffle.`)), head).toBe(false);
    }
  });
  it('"you search your library for a card" (CR 109.5): the same program as the search without its subject', () => {
    const you = compiled('Sorcery', 'You search your library for a card, put that card into your hand, then shuffle.');
    const bare = compiled('Sorcery', 'Search your library for a card, put that card into your hand, then shuffle.');
    expect(fullyAutomated(you)).toBe(true);
    expect(jsonKey(you.abilities)).toBe(jsonKey(bare.abilities));
  });
  it('Glimpse of Tomorrow (CR 701.24a, 303.4f): non-Aura permanent cards first, then Aura cards, the others to the bottom; without the last clause it is not this program', () => {
    const ok = compiled('Sorcery', 'Shuffle all permanents you own into your library, then reveal that many cards from the top of your library. Put all non-Aura permanent cards revealed this way onto the battlefield, then do the same for Aura cards, then put the rest on the bottom of your library in a random order.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json.indexOf('"notSubtypes":["Aura"]')).toBeLessThan(json.indexOf('"subtypes":["Aura"]'));
    expect(fullyAutomated(compiled('Sorcery', 'Shuffle all permanents you own into your library, then reveal that many cards from the top of your library. Put all non-Aura permanent cards revealed this way onto the battlefield, then do the same for Aura cards, then put the rest into your graveyard.'))).toBe(false);
  });
  it("Slimefoot's Survey (CR 305.6): X counts each basic land type once; \"basic land cards\" is another program", () => {
    const ok = compiled('Sorcery', 'Search your library for up to two land cards that each have a basic land type, put them onto the battlefield tapped, then shuffle. Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your library and the rest on the bottom of your library in a random order.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"filter":{"types":["Land"],"subtypes":["Plains","Island","Swamp","Mountain","Forest"]},"min":0,"max":2');
    expect(JSON.stringify(ok.abilities)).not.toContain('"supertypes"');
  });
  it('Call to the Kindred (CR 205.3m): the shared quality is a creature type of the enchanted creature; a shared color is not this program', () => {
    const ok = compiled('Enchantment — Aura', 'Enchant creature\nAt the beginning of your upkeep, you may look at the top five cards of your library. If you do, you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"sharesWith":{"with":{"ref":"attachedTo"},"quality":"creatureType"}');
    expect(fullyAutomated(compiled('Enchantment — Aura', 'Enchant creature\nAt the beginning of your upkeep, you may look at the top five cards of your library. If you do, you may put a creature card that shares a color with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order.'))).toBe(false);
  });
  it('Juxtapose and Amplifire: one target player, no other target; the size is twice the revealed card\'s, only when a creature card was revealed', () => {
    const j = compiled('Sorcery', 'You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them.');
    expect(fullyAutomated(j)).toBe(true);
    expect(JSON.stringify(j.abilities).split('"kind":"player"').length).toBe(2);
    // a condition in front would cover both exchanges: the run is not joined then (review)
    expect(fullyAutomated(compiled('Sorcery', 'If you control an artifact, you and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of lands the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them.'))).toBe(false);
    const a = compiled('Creature — Elemental', "At the beginning of your upkeep, reveal cards from the top of your library until you reveal a creature card. Until your next turn, ~'s base power becomes twice that card's power and its base toughness becomes twice that card's toughness. Put the revealed cards on the bottom of your library in a random order.");
    expect(fullyAutomated(a)).toBe(true);
    expect(JSON.stringify(a.abilities)).toContain('{"op":"if","cond":{"cond":"compare","left":{"q":"count","of":{"ref":"bound","name":"hit"}},"op":">=","right":1}');
    expect(fullyAutomated(compiled('Creature — Elemental', "At the beginning of your upkeep, reveal cards from the top of your library until you reveal a creature card. Until your next turn, ~'s base power becomes that card's power and its base toughness becomes twice that card's toughness. Put the revealed cards on the bottom of your library in a random order."))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-f-31 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-31 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
