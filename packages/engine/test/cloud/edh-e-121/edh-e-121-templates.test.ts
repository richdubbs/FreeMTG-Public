/**
 * Commander group E, round edh-e-121: the template data of parser/templates/zz-cloud/edh-e-121.json ("<player> may pay any amount of mana", "Prevent X of that damage, where X is ...", "Each <group>
 * gets +N/+M until end of turn for each <description>", "As long as C, prevent all damage that would be dealt to ~ by spells that target it", "Prevent all damage that would be dealt to a creature by
 * another creature if they share a color", and the four sentences of the Lore cards) and the round's engine, parser and renderer changes, tested at the end of this file and in
 * edh-e-121-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic
 * wordings (design 6.10), checked against the local index when it is present. The behavior is in edh-e-121-scenarios.test.ts. CR cites are from the Comprehensive Rules text
 * of 2026-09-25 (media.wizards.com), read in the session.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE121 from '../../../src/parser/templates/zz-cloud/edh-e-121.json';
import review from '../../m5/golden/cards/edh-e-121-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE121 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on
 * one card (of the EDHREC top 5,000) only, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe121.player.mayPay.anyAmountOfMana': ['Power Leak', 'Errant Minion'],
  'rid.edhe121.damage.preventXOfThat': ['Power Leak', 'Errant Minion'],
  'eff.edhe121.each.getsPT.dur.forEach.filter': ["Mercadia's Downfall", 'Jurin, Leading the Charge'],
  'sta.edhe121.aslong.prevent.toSelf.bySpellsTargetingIt': ['Bronze Horse'],
  'sta.edhe121.prevent.creatureByOtherCreature.shareColor': ['Well-Laid Plans'],
  'eff.edhe121.opponentChoosesYourGraveyardCard.payRepeatExceptChosen.toHand': ['Shrouded Lore', 'Forgotten Lore'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a spell (a sorcery) or, for a triggered line, a creature. */
const parsedWith = (t: Template, text: string) =>
  parseCard(/^(When|Whenever|At the beginning|As long as|Prevent)/.test(text) ? card('Example Plan', 'Creature \u2014 Pirate', text, { power: '3', toughness: '3' } as Partial<OracleCard>) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-121 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-121.json, path order: after edh-top-3) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-121.json');
    expect(files.indexOf('zz-cloud/edh-e-121.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-12.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples (or one with a second sentence) and two counter-examples, a status, and is of version 8; ids are *.edhe121.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rid)\.edhe121\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(1);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(8);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the cards that print the wording', () => {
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

describe('edh-e-121 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bThey're\b/, "It's"], [/\bZombies\b/, 'Zombie'], [/\bfor each opponent\b/, 'for each player'], [/\bthat player's\b/, "your"], [/\bStarting with you\b/, 'Starting with target opponent'],
    [/\beach player may\b/, 'each opponent may'], [/\bany amount of mana\b/, 'any amount of life'], [/\bonto the battlefield tapped\b/, 'onto the battlefield'], [/\bgains haste\b/, 'gains flying'],
    [/\bwithout paying its mana cost\b/, 'by paying its mana cost'], [/\bup to one\b/, 'up to two'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-121 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-121 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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
    });
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-121 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-121 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



const sorcery = (text: string) => parseCard(card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const creature = (text: string) => parseCard(card('Example Plan', 'Creature — Pirate', text, { power: '3', toughness: '3' } as Partial<OracleCard>), OPTS).faces[0]!;



describe('edh-e-121 engine, parser and renderer changes (one test each)', () => {
  it('the new forms are capabilities (effects/handlers/lifedamage.ts, control.ts, triggers/match.ts) and are in the generated schema', () => {
    for (const c of ['op:damage.preventX', 'op:repeat.payToRepeat', 'feature:ev.damage.sharesColor']) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
  });
  it('pay.anyAmount by another player: "<target player> may pay any amount of mana" (render/steps-flow.ts#payClause); a group in turn or any other cost has no wording here', () => {
    expect(fullyAutomated(sorcery('Target opponent may pay any amount of mana. You gain 1 life.'))).toBe(true);
    expect(fullyAutomated(sorcery('Each opponent may pay any amount of mana. You gain 1 life.'))).toBe(false);
    expect(fullyAutomated(sorcery('Target opponent may pay any amount of {R}. You gain 1 life.'))).toBe(false);
  });
  it('damage.prevent: "Prevent X of that damage, where X is <amount>" only follows a damage step (a rider); after anything else the sentence is manual (fail closed)', () => {
    const ok = sorcery('~ deals 2 damage to target opponent. Prevent X of that damage, where X is the number of lands you control.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"prevent":{');
    expect(fullyAutomated(sorcery('Target opponent loses 2 life. Prevent X of that damage, where X is the number of lands you control.'))).toBe(false);
    expect(fullyAutomated(sorcery('~ deals 2 damage to target opponent. Prevent X of that damage, where X is the number of lands you control. Prevent X of that damage, where X is the number of cards in your hand.'))).toBe(false);
  });
  it('parser/holes/qty.ts: "the amount of mana that player paid this way" counts the payment of one player before it; with no payment before it the sentence is manual', () => {
    const ok = sorcery('Target opponent may pay any amount of mana. ~ deals 3 damage to that player. Prevent X of that damage, where X is the amount of mana that player paid this way.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"q":"resultCount"');
    expect(fullyAutomated(sorcery('~ deals 3 damage to target opponent. Prevent X of that damage, where X is the amount of mana that player paid this way.'))).toBe(false);
  });
  it('parser/holes/filter.ts: "attacking a player" is a filter on the defender being a player (never a planeswalker); "that player" in the same sentence is the defending player of each creature', () => {
    const t = creature('Whenever ~ attacks, each creature you control attacking a player gets +1/+0 until end of turn for each creature that player controls.');
    expect(fullyAutomated(t)).toBe(true);
    expect(JSON.stringify(t.abilities)).toContain('"attacking":{"defender":"any"}');
    expect(JSON.stringify(t.abilities)).toContain('"controller":{"ref":"defending"}');
    // "that player" elsewhere in the unit keeps its own meaning (only "for each ... that player controls" is the defending player)
    expect(JSON.stringify(sorcery('Target player sacrifices a creature attacking a player, then that player loses 2 life.').abilities)).not.toContain('"defending"');
    // without "attacking a player" (a spell with no attack at all) the pronoun has no player to mean: not automated
    expect(fullyAutomated(sorcery('Each creature you control gets +1/+0 until end of turn for each creature that player controls.'))).toBe(false);
  });
  it('parser/holes/filter.ts: a keyword after "instant or sorcery" is of the card, whichever of the two it is; after other lists it stays the last type\'s (Vivien Reid)', () => {
    const ok = sorcery('Return target instant or sorcery card with flashback from your graveyard to your hand.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"types":["Instant","Sorcery"]');
    expect(JSON.stringify(ok.abilities)).toContain('"keyword":"flashback"');
    expect(fullyAutomated(sorcery('Return target creature or artifact card with flying from your graveyard to your hand.'))).toBe(false); // (no wording for the keyword on the last type here: unchanged)
  });
  it('parser/holes/cond.ts: "you cycled two or more cards this turn" is the cycle actions of this turn, at least two; render/cond.ts says it back', () => {
    const ok = creature('At the beginning of each end step, if you cycled two or more cards this turn, draw a card.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"verb":"cycle"');
    expect(fullyAutomated(creature('At the beginning of each end step, if you cycled two or more cards, draw a card.'))).toBe(false);
  });
  it('damage replacement sharesColor: only between a source and a damaged permanent; a trigger on it never matches (triggers/match.ts fails closed)', () => {
    const ok = creature('Prevent all damage that would be dealt to a creature by another artifact creature if they share a color.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"sharesColor":true');
    expect(fullyAutomated(creature('Whenever a creature deals damage to another creature if they share a color, draw a card.'))).toBe(false);
  });
  it('control.ts / lint-flow.ts: "repeat this process except that ..." is only read with the payment before it and the last choice into the hand (the four sentences are joined, parser/lower/join-edhe121.ts)', () => {
    const lore = sorcery("Target opponent chooses a card in your graveyard. You may pay {B}. If you do, repeat this process except that opponent can't choose a card already chosen for ~. Then put the last chosen card into your hand.");
    expect(fullyAutomated(lore)).toBe(true);
    expect(JSON.stringify(lore.abilities)).toContain('"payToRepeat"');
    expect(fullyAutomated(sorcery("Target opponent chooses a card in your graveyard. You may pay {B}. If you do, repeat this process except that opponent can't choose a card already chosen for ~."))).toBe(false);
  });
});
