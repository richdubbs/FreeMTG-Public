/**
 * Commander group F, round edh-f-2 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-2): the template data of parser/templates/zz-cloud/edh-f-2.json (see the file) and the
 * round's parser, engine and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON. Examples are synthetic wordings (design 6.10). CR cites: 400.11b, 105.2b, 603.7, 603.7c, 108.4, 509.1g, 615.1,
 * 701.29a, 401.4, 701.23a-b, 305.6 (cited from memory: the round record lists them as unverified).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { capabilitiesOfDef } from '../../../src/model/cap-walk';
import edhF2 from '../../../src/parser/templates/zz-cloud/edh-f-2.json';
import review from '../../m5/golden/cards/edh-f-2-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhF2 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf2.wish.reveal.multicolored': ['Glittering Wish'],
  'eff.edhf2.putThat.nextEnd.sacrificeWhenLoseControlOfSelf': ['Seraph'],
  'eff.edhf2.tap.allCreaturesBlocking': ['Feint'],
  'eff.edhf2.prevent.combat.byObjAndItsBlockers': ['Feint'],
  'eff.edhf2.look.topN.player.anyBottom.restTop': ['Ransack'],
  'eff.edhf2.search.landOfEachBasicLandType': ["Gaea's Balance"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = {
  'eff.edhf2.wish.reveal.multicolored': 'Sorcery', 'eff.edhf2.tap.allCreaturesBlocking': 'Instant', 'eff.edhf2.prevent.combat.byObjAndItsBlockers': 'Instant',
  'eff.edhf2.look.topN.player.anyBottom.restTop': 'Sorcery', 'eff.edhf2.search.landOfEachBasicLandType': 'Sorcery',
};
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const requiredCapabilities = (step: unknown): string[] => capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [step] } });
const auto = (text: string, type: string): boolean => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };

describe('edh-f-2 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-f-2.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhf2.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhf2\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect(Object.keys(NARROW), t.id).toContain(t.id);
      const cards = golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
  it('design 6.10: no example or counter-example is a real Oracle line (against the local index, when there is one)', () => {
    const index = join(process.env['OPENMTG_CACHE_DIR'] ?? join(process.cwd(), '.cache/scryfall'), 'cards.jsonl');
    if (!existsSync(index)) return;
    const norm = (x: string): string => x.toLowerCase().replace(/\s+/g, ' ').trim();
    const lines = new Set<string>();
    for (const row of readFileSync(index, 'utf8').split('\n')) {
      if (row === '') continue;
      const c = JSON.parse(row) as { name: string; oracle_text?: string; card_faces?: { name: string; oracle_text?: string }[] };
      for (const f of [c, ...(c.card_faces ?? [])]) for (const l of (f.oracle_text ?? '').split('\n')) lines.add(norm(l.split(f.name).join('~')));
    }
    for (const t of MECH) for (const x of [...t.examples.map((e) => e.text), ...t.counterExamples]) expect(lines.has(norm(x)), `${t.id}: ${x}`).toBe(false);
  });
});

describe('edh-f-2 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Angel';
      const first = parsedWith(t.examples[0]!.text, type);
      for (const e of t.examples) {
        const f = parsedWith(e.text, type);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), e.text).toBe(true);
        expect(f.gate.every((g) => g.ok), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c, type);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

describe('edh-f-2 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
  for (const t of MECH) {
    it(`${t.id}`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Angel';
      const text = t.examples[0]!.text;
      const base = jsonKey(parsedWith(text, type).abilities);
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) {
        const w = words[i]!;
        if (!/^[A-Za-z']+[.,]?$/.test(w)) continue;
        const mutated = [...words.slice(0, i), w.replace(/^[A-Za-z']+/, 'zorblax'), ...words.slice(i + 1)].join(' ');
        const f = parsedWith(mutated, type);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === base, mutated).toBe(false);
      }
    }, 120_000);
  }
});

describe('edh-f-2 readings: the wordings the round opens, and what stays manual', () => {
  it('a wish for a multicolored card (CR 400.11b, 105.2b): only `multicolored: true` is a registered outside filter', () => {
    expect(auto('You may reveal a multicolored card you own from outside the game and put it into your hand.', 'Sorcery')).toBe(true);
    expect(requiredCapabilities({ op: 'fromOutside', who: { ref: 'you' }, reveal: true, filter: { multicolored: true } })).not.toContain('feature:fromOutside.filter');
    expect(requiredCapabilities({ op: 'fromOutside', who: { ref: 'you' }, reveal: true, filter: { multicolored: false } })).toContain('feature:fromOutside.filter');
    expect(requiredCapabilities({ op: 'fromOutside', who: { ref: 'you' }, reveal: true, filter: { monocolored: true } })).toContain('feature:fromOutside.filter');
    // near misses stay manual
    expect(auto('You may reveal a monocolored card you own from outside the game and put it into your hand.', 'Sorcery')).toBe(false);
    // the general wish template (eff.r3mech.wish.reveal) now reads a multicolored card of a type too: both fields are matched outside the game (effects/handlers/outside.ts)
    expect(auto('You may reveal a multicolored creature card you own from outside the game and put it into your hand.', 'Sorcery')).toBe(true);
  });
  it('the two sentences of the delayed put and its "sacrifice ... when you lose control of ~" are one instruction (CR 603.7c); any other pair stays apart', () => {
    const base = 'Whenever a creature dealt damage by ~ this turn dies, put that card onto the battlefield under your control at the beginning of the next end step.';
    expect(auto(`${base} Sacrifice the creature when you lose control of ~.`, 'Creature — Angel')).toBe(true);
    expect(auto(`${base} Sacrifice the creature when you lose control of target creature.`, 'Creature — Angel')).toBe(false);
    expect(auto(`${base} Sacrifice the creature when ~ leaves the battlefield.`, 'Creature — Angel')).toBe(false);
    expect(auto(`${base} Exile the creature when you lose control of ~.`, 'Creature — Angel')).toBe(false);
    expect(auto('Whenever a creature dealt damage by ~ this turn dies, return that card to its owner\'s hand at the beginning of the next end step. Sacrifice the creature when you lose control of ~.', 'Creature — Angel')).toBe(false);
  });
  it('creatures blocking an object (CR 509.1g): tapped, and their combat damage prevented with the object\'s; near misses stay manual', () => {
    expect(auto('Tap all creatures blocking target attacking creature.', 'Instant')).toBe(true);
    expect(auto('Prevent all combat damage that would be dealt this turn by target attacking creature and each creature blocking it.', 'Instant')).toBe(true);
    expect(auto('Prevent all combat damage that would be dealt this turn by target attacking creature and each creature blocked by it.', 'Instant')).toBe(false);
    expect(auto('Prevent all combat damage that would be dealt this turn to target attacking creature and each creature blocking it.', 'Instant')).toBe(false);
    expect(auto('Tap all creatures blocked by target attacking creature.', 'Instant')).toBe(false);
  });
  it('a named player\'s library arranged on its top and bottom (CR 701.29a, 401.4): `ofPlayer` only with `fateseal`; the lone sentence and other destinations stay as they were', () => {
    const text = "Look at the top five cards of target player's library. Put any number of them on the bottom of that library in any order and the rest on top of the library in any order.";
    expect(auto(text, 'Sorcery')).toBe(true);
    expect(parsedWith(text, 'Sorcery').templatesUsed).toEqual(['eff.edhf2.look.topN.player.anyBottom.restTop']);
    expect(requiredCapabilities({ op: 'scry', who: { ref: 'you' }, count: 5, fateseal: true, ofPlayer: { ref: 'you' } })).toEqual(expect.arrayContaining(['op:scry.fateseal', 'op:scry.fateseal.ofPlayer']));
    const bad = requiredCapabilities({ op: 'scry', who: { ref: 'you' }, count: 5, ofPlayer: { ref: 'you' } });
    expect(bad.every((c) => ENGINE_CAPABILITIES.has(c))).toBe(false);
    // a group of players is not one library: fail closed (review finding)
    expect(compileCard(card('Example Plan', 'Sorcery', "Look at the top five cards of each opponent's library. Put any number of them on the bottom of that library in any order and the rest on top of the library in any order.")).automation.level).not.toBe('full');
    expect(compileCard(card('Example Plan', 'Sorcery', text)).automation.level).toBe('full');
    expect(capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [{ op: 'scry', who: { ref: 'you' }, count: 5, fateseal: true, ofPlayer: { ref: 'each', who: 'opponent' } }] } }).every((c) => ENGINE_CAPABILITIES.has(c))).toBe(false);
    expect(parsedWith("Look at the top five cards of target player's library.", 'Sorcery').templatesUsed).toEqual(['eff.r4dig.look.topN.player']);
    expect(auto("Look at the top five cards of target player's library. Put any number of them into that player's graveyard and the rest on top of the library in any order.", 'Sorcery')).toBe(false);
    expect(auto("Look at the top five cards of target player's library. Put any number of them on the bottom of that library in any order and the rest into that player's hand.", 'Sorcery')).toBe(false);
  });
  it('"a land card of each basic land type" (CR 305.6) is five LAND descriptions; the listed wording keeps its own JSON', () => {
    const each = parsedWith('Search your library for a land card of each basic land type, put those cards onto the battlefield, then shuffle.', 'Sorcery');
    const listed = parsedWith('Search your library for a Plains card, an Island card, a Swamp card, a Mountain card, and a Forest card, put them onto the battlefield, then shuffle.', 'Sorcery');
    expect(fullyAutomated(each) && fullyAutomated(listed)).toBe(true);
    expect(each.gate.every((g) => g.ok) && listed.gate.every((g) => g.ok)).toBe(true);
    expect(jsonKey(each.abilities)).not.toBe(jsonKey(listed.abilities));
    expect(auto('Search your library for a land card of each basic land type, put those cards into your hand, then shuffle.', 'Sorcery')).toBe(false);
    expect(auto('Search your library for a land card of each basic land type, put those cards onto the battlefield tapped, then shuffle.', 'Sorcery')).toBe(false);
  });
});
