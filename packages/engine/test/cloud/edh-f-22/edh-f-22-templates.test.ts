/**
 * Commander group F, round edh-f-22 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-2, fifth round): the template data of parser/templates/zz-cloud/edh-f-22.json (see the
 * file) and the round's parser and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON. Examples are synthetic wordings (design 6.10). CR cites: 118.4, 118.12, 701.20a, 701.6a, 701.9a, 701.43a, 603.12,
 * 608.2c-d, 401.4 (cited from memory: the round record lists them as unverified).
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
import edhF22 from '../../../src/parser/templates/zz-cloud/edh-f-22.json';
import review from '../../m5/golden/cards/edh-f-22-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhF22 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf22.payAnyLife.theyRevealThatMany.youExileOne': ['Vizkopa Confessor'],
  'eff.edhf22.mayRevealTop.ifSharesType.counter.theyMayCastIt': ["Swindler's Scheme"],
  'eff.edhf22.opponentChoosesExiled.bottom.otherReturnsTapped': ['Coin of Fate'],
  'eff.edhf22.revealsHand.eachBlueInstant.discardUnlessPay4Life': ['Sirocco'],
  'sta.edhf22.exert.asAttacks.whenYouDo.exileTop.playUntilEndOfNextTurn': ['Anep, Vizier of Hazoret'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = {
  'eff.edhf22.payAnyLife.theyRevealThatMany.youExileOne': 'Creature — Cleric', 'eff.edhf22.mayRevealTop.ifSharesType.counter.theyMayCastIt': 'Enchantment',
  'eff.edhf22.opponentChoosesExiled.bottom.otherReturnsTapped': 'Artifact', 'eff.edhf22.revealsHand.eachBlueInstant.discardUnlessPay4Life': 'Instant',
  'sta.edhf22.exert.asAttacks.whenYouDo.exileTop.playUntilEndOfNextTurn': 'Creature — Jackal',
};
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const requiredCapabilities = (step: unknown): string[] => capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [step] } });
const auto = (text: string, type: string): boolean => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };

describe('edh-f-22 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-f-22.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhf22.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhf22\./);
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

describe('edh-f-22 guard G9: examples and counter-examples', () => {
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

describe('edh-f-22 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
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

describe('edh-f-22 readings: the wordings the round opens, and what stays manual', () => {
  const level = (text: string, type: string): string => compileCard(card('Example Plan', type, text)).automation.level;
  it('the joined sentences only: changed sentences stay manual', () => {
    expect(level('When ~ enters, pay any amount of life. Target opponent reveals that many cards from their hand. You choose one of them and that player discards it.', 'Creature — Cleric')).not.toBe('full');
    expect(level('When ~ enters, pay any amount of life. Each opponent reveals that many cards from their hand. You choose one of them and exile it.', 'Creature — Cleric')).not.toBe('full');
    expect(level('Whenever an opponent casts a spell from their hand, you may reveal the top card of your library. If it shares a color with that spell, counter that spell and that opponent may cast the revealed card without paying its mana cost.', 'Enchantment')).not.toBe('full');
    expect(level('Whenever you cast a spell from your hand, you may reveal the top card of your library. If it shares a card type with that spell, counter that spell and that opponent may cast the revealed card without paying its mana cost.', 'Enchantment')).not.toBe('full');
    expect(level('{T}: An opponent chooses one of the exiled cards. You put that card on the bottom of your library and return the other to the battlefield tapped.', 'Artifact')).not.toBe('full');
    expect(level('Target player reveals their hand. For each red instant card revealed this way, that player discards that card unless they pay 4 life.', 'Instant')).not.toBe('full');
    expect(level('Each player reveals their hand. For each blue instant card revealed this way, that player discards that card unless they pay 4 life.', 'Instant')).not.toBe('full');
  });
  it('the exert reading with two sentences after "When you do" (CR 701.43a, 603.12); the older one-sentence reading is unchanged', () => {
    expect(level('You may exert ~ as it attacks. When you do, exile the top two cards of your library. Until the end of your next turn, you may play those cards.', 'Creature — Jackal')).toBe('full');
    const one = parsedWith('You may exert ~ as it attacks. When you do, draw a card.', 'Creature — Jackal');
    expect(fullyAutomated(one)).toBe(true);
    expect(one.templatesUsed).toContain('sta.stdry8.exert.asAttacks.whenYouDo');
    expect(level('You may exert ~ as it attacks. When you do, exile the top two cards of your library. Until end of turn, you may play those cards.', 'Creature — Jackal')).not.toBe('full');
  });
});
