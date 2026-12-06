/**
 * Target taxes the computer must count before aiming removal (CR 702.21a, 603.2, 118.3): Frost Titan's "counter that spell or ability unless its
 * controller pays {2}", "Ward—Discard a card" with no other card in hand, "Ward—Sacrifice a creature" with no creature; and a player with hexproof
 * (Leyline of Sanctity, Shalai, CR 702.11b) is not a target the bot plans for.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const TITAN = card({ name: 'Frost Titan', mana_cost: '{4}{U}{U}', cmc: 6, type_line: 'Creature — Giant', colors: ['U'], power: '6', toughness: '6',
  oracle_text: 'Whenever this creature becomes the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {2}.\n'
    + 'Whenever this creature enters or attacks, tap target permanent. It doesn\'t untap during its controller\'s next untap step.' } as never);
const REGENT = card({ name: 'Westgate Regent', mana_cost: '{3}{B}{B}', cmc: 5, type_line: 'Creature — Vampire', colors: ['B'], power: '4', toughness: '4',
  oracle_text: 'Flying\nWard—Discard a card.' } as never);
const SAC_WARD = card({ name: 'Sac Ward', mana_cost: '{3}{B}{B}', cmc: 5, type_line: 'Creature — Vampire', colors: ['B'], power: '4', toughness: '4',
  oracle_text: 'Flying\nWard—Sacrifice a creature.' } as never);
const defs = [TITAN, REGENT, SAC_WARD];
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

/** The computer (p1) plays its whole turn 1; Bob only passes. */
function computerTurn(s: GameState, p2Life?: number): GameState {
  if (p2Life !== undefined) s.players.find((p) => p.id === 'p2')!.life = p2Life;
  for (let n = 0; n < 80 && !s.result && s.turn.number === 1 && s.pending; n++) {
    const d = s.pending; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n) : { type: 'pass', player: d.player }).state;
  }
  return s;
}
const SWAMPS = (n: number): string[] => Array(n).fill('Swamp') as string[];

describe('Frost Titan\'s {2} tax', () => {
  it('Murder with no spare mana: not wasted on the Titan; Grizzly Bears dies instead', () => {
    const s = computerTurn(scenario(['Murder', 'Swamp', 'Grizzly Bears'], { defs, p1: { hand: ['Murder'], battlefield: SWAMPS(3) }, p2: { battlefield: ['Frost Titan', 'Grizzly Bears'] } }));
    expect(texts(s).some((t) => /Murder is countered/.test(t))).toBe(false);
    expect(battlefieldNames(s, 'p2')).toEqual(['Frost Titan']);
  });
  it('with two spare mana: the tax is paid and the Titan dies', () => {
    const s = computerTurn(scenario(['Murder', 'Swamp'], { defs, p1: { hand: ['Murder'], battlefield: SWAMPS(5) }, p2: { battlefield: ['Frost Titan'] } }));
    expect(battlefieldNames(s, 'p2')).toEqual([]);
  });
});

describe('ward paid with a card or a creature', () => {
  it('"Ward—Discard a card", Murder the last card in hand: Murder goes to the Bears', () => {
    const s = computerTurn(scenario(['Murder', 'Swamp', 'Grizzly Bears'], { defs, p1: { hand: ['Murder'], battlefield: SWAMPS(3) }, p2: { battlefield: ['Westgate Regent', 'Grizzly Bears'] } }));
    expect(battlefieldNames(s, 'p2')).toEqual(['Westgate Regent']);
  });
  it('with a card to spare: the card is discarded and the Regent dies', () => {
    const s = computerTurn(scenario(['Murder', 'Swamp', 'Shivan Dragon'], { defs, p1: { hand: ['Murder', 'Shivan Dragon'], battlefield: SWAMPS(3) }, p2: { battlefield: ['Westgate Regent'] } }));
    expect(battlefieldNames(s, 'p2')).toEqual([]);
  });
  it('"Ward—Sacrifice a creature" with no creature: Murder goes to the Bears', () => {
    const s = computerTurn(scenario(['Murder', 'Swamp', 'Grizzly Bears'], { defs, p1: { hand: ['Murder'], battlefield: SWAMPS(3) }, p2: { battlefield: ['Sac Ward', 'Grizzly Bears'] } }));
    expect(battlefieldNames(s, 'p2')).toEqual(['Sac Ward']);
  });
});

describe('a player with hexproof', () => {
  it('Shalai (player and other creatures hexproof), opponent at 3: no Bolt into the 3/4', () => {
    const s = computerTurn(scenario(['Lightning Bolt', 'Mountain', 'Shalai, Voice of Plenty', 'Grizzly Bears'],
      { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Shalai, Voice of Plenty', 'Grizzly Bears'] } }), 3);
    expect(texts(s).some((t) => /casts Lightning Bolt/.test(t))).toBe(false);
  });
  it('Leyline of Sanctity, opponent at 3, nothing else to hit: no tries at the face', () => {
    const s = computerTurn(scenario(['Lightning Bolt', 'Mountain', 'Leyline of Sanctity'],
      { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Leyline of Sanctity'] } }), 3);
    expect(texts(s).filter((t) => /Alice cancels/.test(t))).toEqual([]);
  });
});
