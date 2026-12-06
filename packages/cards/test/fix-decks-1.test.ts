/**
 * Deck check and decklist fixes: a meld pair's back face is no deck card (CR 712.4b), a Commander section is refused in casual too (CR 903.3), Duel
 * Commander's banned-as-commander cards are not offered as the commander, and the Magic Workstation / XMage "[SET] name" printing is read.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '@openmtg/engine';
import { canAddCommander } from '../src/formats/commander';
import { findFormat } from '../src/formats/formats';
import { validateDeck } from '../src/formats/validate';
import { parseDecklist } from '../src/decklist';

const c = (name: string, extra: Partial<OracleCard> & { legalities?: Record<string, string> } = {}): OracleCard =>
  ({ name, layout: 'normal', type_line: 'Creature — Bear', oracle_text: '', color_identity: [], ...extra }) as OracleCard;
const e = (count: number, card: OracleCard) => ({ card, count });
const all = { legacy: 'legal', commander: 'legal', duel: 'legal', brawl: 'legal' };
const plains = c('Plains', { type_line: 'Basic Land — Plains', color_identity: ['W'], legalities: all });
const parts = [
  { object: 'related_card', id: 'a', component: 'meld_part', name: 'Bruna, the Fading Light', type_line: 'Legendary Creature — Angel Horror' },
  { object: 'related_card', id: 'b', component: 'meld_part', name: 'Gisela, the Broken Blade', type_line: 'Legendary Creature — Angel Horror' },
  { object: 'related_card', id: 'c', component: 'meld_result', name: 'Brisela, Voice of Nightmares', type_line: 'Legendary Creature — Eldrazi Angel' },
] as unknown as OracleCard['all_parts'];
const brisela = c('Brisela, Voice of Nightmares', { layout: 'meld', type_line: 'Legendary Creature — Eldrazi Angel', power: '9', toughness: '10', color_identity: ['W'], all_parts: parts, legalities: all });
const bruna = c('Bruna, the Fading Light', { layout: 'meld', type_line: 'Legendary Creature — Angel Horror', power: '5', toughness: '7', color_identity: ['W'], all_parts: parts, legalities: all });
const codes = (r: ReturnType<typeof validateDeck>) => r.problems.filter((p) => p.severity === 'error').map((p) => p.code);

describe('a meld pair\'s back face is no card (CR 712.4b)', () => {
  it('refused in the main deck in every format, casual included; the front faces are fine', () => {
    for (const f of ['legacy', 'casual']) {
      const r = validateDeck({ main: [e(4, brisela), e(56, plains)] }, f);
      expect(r.valid).toBe(false);
      expect(codes(r)).toContain('not-a-card');
    }
    expect(validateDeck({ main: [e(4, bruna), e(56, plains)] }, 'legacy').valid).toBe(true);
  });

  it('refused as the commander, and never offered as one', () => {
    const r = validateDeck({ main: [e(99, plains)], commander: [e(1, brisela)] }, 'commander');
    expect(codes(r)).toContain('not-a-card');
    for (const style of ['commander', 'brawl'] as const) expect(canAddCommander([], brisela, style)).toBe(false);
    expect(canAddCommander([], bruna, 'commander')).toBe(true);
  });
});

describe('a Commander section in casual (CR 903.3)', () => {
  it('is an error, as the game refuses it', () => {
    const atraxa = c("Atraxa, Praetors' Voice", { type_line: 'Legendary Creature — Phyrexian Angel Horror', power: '4', toughness: '4' });
    const r = validateDeck({ main: [e(99, plains)], commander: [e(1, atraxa)] }, 'casual');
    expect(r.valid).toBe(false);
    expect(codes(r)).toEqual(['commander-not-allowed']);
    expect(validateDeck({ main: [e(100, plains)] }, 'casual').valid).toBe(true);
  });
});

describe('Duel Commander banned-as-commander cards are not offered as the commander', () => {
  const edgar = c('Edgar Markov', { type_line: 'Legendary Creature — Vampire Knight', power: '4', toughness: '4', legalities: { ...all, duel: 'restricted' } });
  it('canAddCommander with the format agrees with the deck check', () => {
    const duel = findFormat('duel')!;
    expect(validateDeck({ main: [e(99, plains)], commander: [e(1, edgar)] }, duel).problems.map((p) => p.code)).toContain('banned-as-commander');
    expect(canAddCommander([], edgar, 'commander', duel)).toBe(false);
    expect(canAddCommander([], edgar, 'commander', findFormat('commander')!)).toBe(true);
    expect(canAddCommander([], bruna, 'commander', duel)).toBe(true);
  });
});

describe('decklist: the printing written before the name', () => {
  it('reads a Magic Workstation .dec file and the XMage "[SET:number]" form', () => {
    const r = parseDecklist('// Deck file for Magic Workstation (http://www.magicworkstation.com)\n// NAME : Burn\n        4 [M10] Lightning Bolt\n        20 [M10] Mountain\nSB:  2 [M10] Duress\n1 [M10:146] Shock\n');
    expect(r.errors).toEqual([]);
    expect(r.main.map((l) => [l.count, l.name, l.set, l.collectorNumber])).toEqual([[4, 'Lightning Bolt', 'M10', undefined], [20, 'Mountain', 'M10', undefined], [1, 'Shock', 'M10', '146']]);
    expect(r.sideboard.map((l) => [l.count, l.name, l.set])).toEqual([[2, 'Duress', 'M10']]);
    expect(parseDecklist('1 [A] Black Lotus').main.map((l) => [l.name, l.set])).toEqual([['Black Lotus', 'A']]);
  });
});
