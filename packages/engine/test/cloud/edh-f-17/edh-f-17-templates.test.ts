/**
 * Commander group F, round edh-f-17 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-2, fourth round): the template data of parser/templates/zz-cloud/edh-f-17.json (see the
 * file) and the round's parser and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON. Examples are synthetic wordings (design 6.10). CR cites: 406.3, 401.4, 608.2c-d, 208.1, 613.4c, 603.7, 614.1c,
 * 202.3, 305.6 (cited from memory: the round record lists them as unverified).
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
import edhF17 from '../../../src/parser/templates/zz-cloud/edh-f-17.json';
import review from '../../m5/golden/cards/edh-f-17-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhF17 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf17.chooseExiled.exileLibrary.chosenOnTop': ['Mirror of Fate'],
  'eff.edhf17.exileTop.ifCreature.selfGetsItsPT': ['Bioplasm'],
  'eff.edhf17.returnThose.nextEnd.landsEnterTapped': ['Silver Surfer, Cosmic Voyager'],
  'eff.edhf17.putHit.loseLifeItsManaValue.restBottomRandom': ['Jhoira, Weatherlight Corsair'],
  'eff.edhf17.dig.upToOneTop.rest.bottomRandom': ['Nael, Avizoa Aeronaut'],
  'eff.edhf17.thenIf.fiveBasicLandTypes': ['Nael, Avizoa Aeronaut'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = {
  'eff.edhf17.chooseExiled.exileLibrary.chosenOnTop': 'Artifact', 'eff.edhf17.exileTop.ifCreature.selfGetsItsPT': 'Creature — Ooze',
  'eff.edhf17.returnThose.nextEnd.landsEnterTapped': 'Creature — Alien', 'eff.edhf17.putHit.loseLifeItsManaValue.restBottomRandom': 'Creature — Human',
  'eff.edhf17.dig.upToOneTop.rest.bottomRandom': 'Sorcery', 'eff.edhf17.thenIf.fiveBasicLandTypes': 'Sorcery',
};
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const requiredCapabilities = (step: unknown): string[] => capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [step] } });
const auto = (text: string, type: string): boolean => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };

describe('edh-f-17 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-f-17.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhf17.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhf17\./);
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

describe('edh-f-17 guard G9: examples and counter-examples', () => {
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

describe('edh-f-17 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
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

describe('edh-f-17 readings: the wordings the round opens, and what stays manual', () => {
  const level = (text: string, type: string): string => compileCard(card('Example Plan', type, text)).automation.level;
  it('the joined sentences only: a changed second sentence stays manual and each first sentence alone keeps its older reading', () => {
    expect(level('{T}: Choose up to seven face-up exiled cards you own. Exile all the cards from your library, then put the chosen cards into your hand.', 'Artifact')).not.toBe('full');
    expect(level("Whenever ~ attacks, exile the top card of your library. If it's a creature card, ~ gets +X/+Y until end of turn, where X is the exiled creature card's toughness and Y is its power.", 'Creature — Ooze')).not.toBe('full');
    expect(parsedWith('Whenever ~ attacks, exile the top card of your library.', 'Creature — Ooze').templatesUsed).not.toContain('eff.edhf17.exileTop.ifCreature.selfGetsItsPT');
    const twoOnly = parsedWith("When ~ enters, exile any number of other target permanents you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step.", 'Creature — Alien');
    expect(fullyAutomated(twoOnly)).toBe(true);
    expect(twoOnly.templatesUsed).not.toContain('eff.edhf17.returnThose.nextEnd.landsEnterTapped');
    expect(level("When ~ enters, exile any number of other target permanents you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step. If a creature enters this way, it enters tapped.", 'Creature — Alien')).not.toBe('full');
  });
  it('the Jhoira sentences need the reveal-until step before them (its bound names); without it they stay manual', () => {
    const tail = "You put that card onto the battlefield under your control and lose life equal to that permanent's mana value. That player puts the rest of the revealed cards on the bottom of their library in a random order.";
    expect(level(`Whenever ~ attacks, target opponent reveals cards from the top of their library until they reveal a creature card. ${tail}`, 'Creature — Human')).toBe('full');
    expect(level(`Whenever ~ attacks, target opponent reveals the top card of their library. ${tail}`, 'Creature — Human')).not.toBe('full');
    expect(level(`Whenever ~ attacks, ${tail.charAt(0).toLowerCase()}${tail.slice(1)}`, 'Creature — Human')).not.toBe('full');
  });
  it('"up to one of them on top ... the rest on the bottom in a random order" (CR 401.4) and "then if there are five basic land types among lands you control" (CR 305.6)', () => {
    expect(level('Look at the top four cards of your library. Put up to one of them on top of your library and the rest on the bottom in a random order.', 'Sorcery')).toBe('full');
    expect(level('Put up to one of them on top of your library and the rest on the bottom in a random order.', 'Sorcery')).not.toBe('full');
    expect(level('Scry 1. Then if there are five basic land types among lands you control, draw a card.', 'Sorcery')).toBe('full');
    expect(level('Scry 1. Then if there are four basic land types among lands you control, draw a card.', 'Sorcery')).not.toBe('full');
    // review: the older "five or more" reading keeps its own JSON and wording
    expect(level('Scry 1. If there are five or more basic land types among lands you control, draw a card.', 'Sorcery')).toBe('full');
    expect(level('Scry 1. Then if there are five basic land types among lands your opponents control, draw a card.', 'Sorcery')).not.toBe('full');
  });
});
