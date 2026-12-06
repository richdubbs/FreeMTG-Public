/**
 * Commander group F, round edh-f-32 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-2, seventh round): the template data of parser/templates/zz-cloud/edh-f-32.json (see the
 * file) and the round's parser and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON. Examples are synthetic wordings (design 6.10). CR cites: 705.1-705.2, 108.3, 108.4, 701.24a, 121.1, 608.2e, 107.4,
 * 701.17a, 401.4 (cited from memory: the round record lists them as unverified).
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
import edhF32 from '../../../src/parser/templates/zz-cloud/edh-f-32.json';
import review from '../../m5/golden/cards/edh-f-32-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhF32 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf32.flipCoin.lose.chosenOpponentGainsControlOfSelf': ['Goblin Festival'],
  'eff.edhf32.eachPlayer.shufflesHandAndOwnedPermanents.drawsThatMany': ['The Great Aurora'],
  'eff.edhf32.revealTopTen.millPerBlueSymbol.revealedToBottom': ['Sanity Grinding'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = {
  'eff.edhf32.flipCoin.lose.chosenOpponentGainsControlOfSelf': 'Enchantment', 'eff.edhf32.eachPlayer.shufflesHandAndOwnedPermanents.drawsThatMany': 'Sorcery',
  'eff.edhf32.revealTopTen.millPerBlueSymbol.revealedToBottom': 'Sorcery',
};
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const requiredCapabilities = (step: unknown): string[] => capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [step] } });
const auto = (text: string, type: string): boolean => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };

describe('edh-f-32 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-f-32.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhf32.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhf32\./);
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

describe('edh-f-32 guard G9: examples and counter-examples', () => {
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

describe('edh-f-32 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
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

describe('edh-f-32 readings: the wordings the round opens, and what stays manual', () => {
  const level = (text: string, type: string): string => compileCard(card('Example Plan', type, text)).automation.level;
  it('the lost flip with a chosen opponent keeps its own JSON; the older "an opponent gains control" wording is unchanged', () => {
    const chosen = parsedWith('{2}: ~ deals 1 damage to any target. Flip a coin. If you lose the flip, choose one of your opponents. That player gains control of ~.', 'Enchantment');
    const older = parsedWith('{2}: ~ deals 1 damage to any target. Flip a coin. If you lose the flip, an opponent gains control of ~.', 'Enchantment');
    expect(fullyAutomated(chosen) && fullyAutomated(older)).toBe(true);
    expect(chosen.gate.every((g) => g.ok) && older.gate.every((g) => g.ok)).toBe(true);
    expect(jsonKey(chosen.abilities)).not.toBe(jsonKey(older.abilities));
    expect(level('{2}: Flip a coin. If you win the flip, choose one of your opponents. That player gains control of ~.', 'Enchantment')).not.toBe('full');
    expect(level('{2}: Flip a coin. If you lose the flip, choose one of your opponents. That player gains control of target creature.', 'Enchantment')).not.toBe('full');
  });
  it('near misses of the other two wordings stay manual', () => {
    expect(level('Each player shuffles all cards from their hand and all permanents they control into their library, then draws that many cards.', 'Sorcery')).not.toBe('full');
    expect(level('Each opponent shuffles all cards from their hand and all permanents they own into their library, then draws that many cards.', 'Sorcery')).not.toBe('full');
    expect(level('Reveal the top ten cards of your library. For each red mana symbol in the mana costs of the revealed cards, target opponent mills a card. Then put the cards you revealed this way on the bottom of your library in any order.', 'Sorcery')).not.toBe('full');
    expect(level('Reveal the top five cards of your library. For each blue mana symbol in the mana costs of the revealed cards, target opponent mills a card. Then put the cards you revealed this way on the bottom of your library in any order.', 'Sorcery')).not.toBe('full');
  });
});
