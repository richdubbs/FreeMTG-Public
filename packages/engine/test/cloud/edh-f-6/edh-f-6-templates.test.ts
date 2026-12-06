/**
 * Commander group F, round edh-f-6: the template data of parser/templates/zz-cloud/edh-f-6.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-f-6-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF6 from '../../../src/parser/templates/zz-cloud/edh-f-6.json';
import review from '../../m5/golden/cards/edh-f-6-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF6 as Template[];
const MECH_COUNT = 7;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf6.anyPlayerMayPay.ifNoOneDoes': ['Rhystic Circle'],
  'ch.edhf6.mayExile.aAndB': ['Fugitive of the Judoon'],
  'eff.edhf6.choose.number': ['Void'],
  'rst.edhf6.cast.self.opponentTurn': ['Delirium'],
  'eff.edhf6.tap.thatPlayersCreature.damagePower.preventCombat': ['Delirium'],
  'ch.edhf6.maySacrificeSelf.andPay': ['Preferred Selection'],
  'eff.edhf6.dig.putBottom.only': ['Preferred Selection'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-f-6 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-6.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-6.json');
    expect(files.indexOf('zz-cloud/edh-f-6.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-6.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf6.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhf6\./);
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

describe('edh-f-6 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-6 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-6 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-f-6: the parser, lowering and renderer changes (one test each)', () => {
  it('parser/holes/edhf6.ts (CR 608.2c-d, 107.1): "that number" / "the number" is the number an earlier "Choose a number" chose; with no such choice the sentence is manual; "the number of ..." stays a count', () => {
    const ok = compiled('Sorcery', 'Choose a number. Destroy all creatures with mana value equal to that number.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"manaValue":{"op":"==","value":{"q":"chosenNumber","link":"chosenNumber"}}');
    expect(fullyAutomated(compiled('Sorcery', 'Destroy all creatures with mana value equal to that number.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Destroy all creatures with mana value equal to the number.'))).toBe(false);
    const count = compiled('Sorcery', 'You gain life equal to the number of creatures you control.');
    expect(fullyAutomated(count)).toBe(true);
    expect(JSON.stringify(count.abilities)).not.toContain('chosenNumber');
  });
  it('parser/holes/stddsk.ts#cardsOfTemplateZone (CR 202.3, 701.9a): "discards all nonland cards with mana value equal to the number" are cards of the revealed hand; a fixed mana value is not this reading', () => {
    const ok = compiled('Sorcery', 'Choose a number. Target player reveals their hand and discards all nonland cards with mana value equal to the number.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"op":"discard","who":{"ref":"target","id":"t0"},"count":"hand","filter":{"notTypes":["Land"],"manaValue":{"op":"==","value":{"q":"chosenNumber","link":"chosenNumber"}},"isCard":true}}');
    expect(compiled('Sorcery', 'Target player reveals their hand and discards all nonland cards with mana value 3.').templatesUsed).not.toContain('eff.edhv51.player.revealHand.discardAll.filter');
  });
  it('lower/ability.ts#joinGroupMayElse (CR 118.12, 101.4): "Any player may pay {1}. If no one does, ..." is one instruction with the effects in the else; "If a player does" keeps its own reading', () => {
    const ok = compiled('Enchantment', '{2}: Any player may pay {1}. If no one does, you gain 3 life.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"op":"pay","who":{"ref":"each","who":"player"},"cost":{"mana":[{"kind":"generic","amount":1}]},"else":[{"op":"gainLife","who":{"ref":"you"},"amount":3}]}');
    expect(JSON.stringify(compiled('Enchantment', '{2}: Any player may pay 2 life. If a player does, you gain 3 life.').abilities)).toContain('"then":[{"op":"gainLife"');
  });
  it('lower/join-edhf6.ts (CR 102.1, 115.1): the three sentences about "that player" are joined only in exactly that shape; another third sentence leaves them apart (manual)', () => {
    const ok = compiled('Instant', 'Cast ~ only during an opponent\'s turn.\nTap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"filter":{"types":["Creature"],"controller":{"ref":"active"}}');
    expect(JSON.stringify(ok.abilities)).toContain('"to":{"ref":"active"}');
    expect(fullyAutomated(compiled('Instant', 'Cast ~ only during an opponent\'s turn.\nTap target creature that player controls. That creature deals damage equal to its power to the player. Draw a card.'))).toBe(false);
    // review: without the cast restriction nothing says who "that player" is: manual
    expect(fullyAutomated(compiled('Instant', 'Tap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.'))).toBe(false);
    // review: after a sentence that names a player, "that player" is that player (the older per-sentence reading), never the active player
    const named = compiled('Instant', 'Target opponent loses 2 life. Tap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.');
    expect(JSON.stringify(named.abilities)).not.toContain('"ref":"active"');
    expect(named.templatesUsed).not.toContain('eff.edhf6.tap.thatPlayersCreature.damagePower.preventCombat');
    // review: in a trigger the player is the trigger's, not the active player
    expect(JSON.stringify(compiled('Enchantment', 'Whenever an opponent casts a spell, tap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.').abilities)).not.toContain('"ref":"active"');
  });
  it('render/costs.ts#costVerbs (CR 118.3): two exiles said with one verb, and the sacrifice of ~ said before the mana, are the payments they were', () => {
    const two = compiled('Enchantment', 'When ~ enters, you may exile a Goblin you control and an enchantment you control. If you do, draw two cards.');
    expect(fullyAutomated(two)).toBe(true);
    expect(JSON.stringify(two.abilities)).toContain('"cost":{"other":[{"kind":"exileFrom","zone":"battlefield","count":1,"filter":{"subtypes":["Goblin"],"controller":"you"}},{"kind":"exileFrom","zone":"battlefield","count":1,"filter":{"types":["Enchantment"],"controller":"you"}}]}');
    const sac = compiled('Enchantment', 'At the beginning of your upkeep, you may sacrifice ~ and pay {2}{G}. If you do, draw two cards.');
    expect(fullyAutomated(sac)).toBe(true);
    expect(JSON.stringify(sac.abilities)).toContain('"other":[{"kind":"sacrifice","filter":{"self":true},"count":1,"self":true}]');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-f-6 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-6 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
