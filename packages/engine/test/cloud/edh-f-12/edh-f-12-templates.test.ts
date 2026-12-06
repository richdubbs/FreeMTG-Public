/**
 * Commander group F, round edh-f-12 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-2, third round): the template data of parser/templates/zz-cloud/edh-f-12.json (see the
 * file) and the round's parser and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON. Examples are synthetic wordings (design 6.10). CR cites: 603.7, 603.4, 208.1, 701.20a, 608.2c-d, 105.1, 615.1,
 * 701.9a, 701.23a, 201.2 (cited from memory: the round record lists them as unverified).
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
import edhF12 from '../../../src/parser/templates/zz-cloud/edh-f-12.json';
import review from '../../m5/golden/cards/edh-f-12-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhF12 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf12.delay.selfLeavesOrUntapped': ['Merieke Ri Berit'],
  'eff.edhf12.eachRevealsTop.ifAllCreatures.putOntoBattlefield': ['Game Preserve'],
  'eff.edhf12.choosePermanent.preventCombatIfSharesColor': ['Guard Dogs'],
  'eff.edhf12.revealDiscardOfTheirChoice.thenTheyOfYours': ['Rakdos Augermage'],
  'eff.edhf12.revealSearchSameName.hellbentAnyCard': ['Infernal Tutor'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = {
  'eff.edhf12.delay.selfLeavesOrUntapped': 'Creature — Human', 'eff.edhf12.eachRevealsTop.ifAllCreatures.putOntoBattlefield': 'Enchantment',
  'eff.edhf12.choosePermanent.preventCombatIfSharesColor': 'Creature — Dog', 'eff.edhf12.revealDiscardOfTheirChoice.thenTheyOfYours': 'Creature — Wizard',
  'eff.edhf12.revealSearchSameName.hellbentAnyCard': 'Sorcery',
};
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const requiredCapabilities = (step: unknown): string[] => capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [step] } });
const auto = (text: string, type: string): boolean => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };

describe('edh-f-12 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-f-12.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhf12.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhf12\./);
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

describe('edh-f-12 guard G9: examples and counter-examples', () => {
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

describe('edh-f-12 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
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

describe('edh-f-12 readings: the wordings the round opens, and what stays manual', () => {
  const level = (text: string, type: string): string => compileCard(card('Example Plan', type, text)).automation.level;
  it('"when ~ leaves the battlefield or becomes untapped" (CR 603.7) is a delayed trigger of either event of the object itself', () => {
    expect(level('{T}: Tap target creature. When ~ leaves the battlefield or becomes untapped, untap that creature.', 'Creature — Human')).toBe('full');
    expect(level('{T}: Tap target creature. When ~ leaves the battlefield or becomes tapped, untap that creature.', 'Creature — Human')).not.toBe('full');
    expect(level('{T}: Tap target creature. When target creature leaves the battlefield or becomes untapped, untap that creature.', 'Creature — Human')).not.toBe('full');
  });
  it('"you control each creature on the battlefield with the greatest power" (CR 208.1, 603.4): its own condition, not the "or tied" one', () => {
    const each = parsedWith('At the beginning of combat on your turn, if you control each creature on the battlefield with the greatest power, draw a card.', 'Enchantment');
    const tied = parsedWith('At the beginning of combat on your turn, if you control the creature with the greatest power or tied for the greatest power, draw a card.', 'Enchantment');
    expect(fullyAutomated(each) && fullyAutomated(tied)).toBe(true);
    expect(each.gate.every((g) => g.ok) && tied.gate.every((g) => g.ok)).toBe(true);
    expect(jsonKey(each.abilities)).not.toBe(jsonKey(tied.abilities));
    expect(level('At the beginning of combat on your turn, if you control each creature on the battlefield with the greatest toughness, draw a card.', 'Enchantment')).not.toBe('full');
    expect(level('At the beginning of combat on your turn, if you control each creature on the battlefield with the least power, draw a card.', 'Enchantment')).not.toBe('full');
  });
  it('the joined pairs only: each first sentence alone keeps its older reading, and a changed second sentence stays manual', () => {
    expect(level("At the beginning of your upkeep, each player reveals the top card of their library. If all cards revealed this way are land cards, put those cards onto the battlefield under their owners' control.", 'Enchantment')).not.toBe('full');
    expect(level('{T}: Choose a permanent you control. Prevent all combat damage target creature would deal this turn if it shares a creature type with that permanent.', 'Creature — Dog')).not.toBe('full');
    expect(level('{T}: Choose a creature you control. Prevent all combat damage target creature would deal this turn if it shares a color with that permanent.', 'Creature — Dog')).not.toBe('full');
    expect(level("{T}: Reveal your hand and discard a card of target opponent's choice. Then that player reveals their hand and discards a card at random.", 'Creature — Wizard')).not.toBe('full');
    expect(level("{T}: Reveal your hand and discard a card of each opponent's choice. Then that player reveals their hand and discards a card of your choice.", 'Creature — Wizard')).not.toBe('full');
    expect(parsedWith('Reveal a card from your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle.', 'Sorcery').templatesUsed).not.toContain('eff.edhf12.revealSearchSameName.hellbentAnyCard');
    expect(level('Reveal a card from your hand. Search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle. If you have no cards in hand, instead search your library for a land card, put it into your hand, then shuffle.', 'Sorcery')).not.toBe('full');
  });
});
