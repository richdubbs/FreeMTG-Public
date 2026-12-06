/**
 * CR 601.2c, 115.1: a spell with no legal target says what on the table can't be chosen, and why (protection, hexproof, shroud), so the player who
 * sees a creature on the table learns why the spell is not offered. Real wordings: Murder, Auriok Champion, Gladecover Scout, Blastoderm, Giant Growth.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { castDenial, compileCard } from '../../src/index';
import { find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const defs = [
  card('Murder', 'Instant', 'Destroy target creature.', { cost: '{1}{B}{B}', colors: ['B'] }),
  card('Giant Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.', { cost: '{G}', colors: ['G'] }),
  card('Auriok Champion', 'Creature — Human Cleric', 'Protection from black and from red\nWhenever another creature enters, you may gain 1 life.', { cost: '{W}{W}', pt: ['1', '1'], colors: ['W'] }),
  card('Gladecover Scout', 'Creature — Elf Scout', 'Hexproof (This creature can\'t be the target of spells or abilities your opponents control.)', { cost: '{G}', pt: ['1', '1'], colors: ['G'] }),
  card('Blastoderm', 'Creature — Beast', 'Shroud (This creature can\'t be the target of spells or abilities.)\nFading 3 (This creature enters with three fade counters on it. At the beginning of your upkeep, remove a fade counter from it. If you can\'t, sacrifice it.)', { cost: '{2}{G}{G}', pt: ['5', '5'], colors: ['G'] }),
];
const FIX = ['Swamp', 'Forest', 'Plains'];
const lands = ['Swamp', 'Swamp', 'Swamp', 'Forest'];
const why = (s: GameState, name: string): string => castDenial(s, 'p1', find(s, name, 'hand', 'p1'))?.message ?? '';

describe('no legal target: the creatures that can\'t be chosen are named with the reason', () => {
  it('Murder against Auriok Champion and Gladecover Scout', () => {
    const s = scenario(FIX, { p1: { hand: ['Murder'], battlefield: lands }, p2: { battlefield: ['Auriok Champion', 'Auriok Champion', 'Gladecover Scout'] }, defs });
    expect(why(s, 'Murder')).toBe("Murder needs a target but there is no legal one: Auriok Champion (it has protection from black), Gladecover Scout (it has hexproof) can't be chosen.");
  });
  it('Giant Growth with only a Blastoderm of its own (shroud)', () => {
    const s = scenario(FIX, { p1: { hand: ['Giant Growth'], battlefield: [...lands, 'Blastoderm'] }, defs });
    expect(why(s, 'Giant Growth')).toBe("Giant Growth needs a target but there is no legal one: Blastoderm (it has shroud) can't be chosen.");
  });
  it('an empty table keeps the plain sentence', () => {
    const s = scenario(FIX, { p1: { hand: ['Murder'], battlefield: lands }, defs });
    expect(why(s, 'Murder')).toBe('Murder needs a target but there is no legal one.');
  });
});
