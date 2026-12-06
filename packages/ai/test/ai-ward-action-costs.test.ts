/**
 * Ward costs that are not mana (CR 702.21a, 118.3): "Ward—Discard a card" with no other card in hand and "Ward—Sacrifice a creature" with no creature can't be
 * paid, so the computer aims its removal elsewhere instead of throwing it away. Real wordings: Sunset Saboteur, Evin, Waterdeep Opportunist, Shock, Murder.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const SAB = card({ name: 'Sunset Saboteur', mana_cost: '{1}{B}', cmc: 2, type_line: 'Creature — Human Rogue', colors: ['B'], power: '4', toughness: '1',
  oracle_text: 'Menace\nWard—Discard a card.\nWhenever this creature attacks, put a +1/+1 counter on target creature an opponent controls.' } as never);
const EVIN = card({ name: 'Evin, Waterdeep Opportunist', mana_cost: '{3}{B}', cmc: 4, type_line: 'Legendary Creature — Human Rogue', colors: ['B'], power: '2', toughness: '4',
  oracle_text: 'Menace\nWard—Sacrifice a creature.\nEvin gets +2/+0 for each Treasure you control.\nWhenever one or more players sacrifice one or more creatures, you create a tapped Treasure token. This ability triggers only once each turn.' } as never);
const DEFS = [SAB, EVIN];
function computerTurn(s: GameState): GameState {
  for (let n = 0; n < 80 && !s.result && s.turn.number === 1 && s.pending; n++) {
    const d = s.pending; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n) : { type: 'pass', player: d.player }).state;
  }
  return s;
}

describe('ward costs that are an action', () => {
  it('Shock is its only card: Sunset Saboteur (ward, discard a card) is left alone, the Bears die', () => {
    let s = scenario(['Mountain', 'Shock', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Shock'], battlefield: ['Mountain'] }, p2: { battlefield: ['Sunset Saboteur', 'Grizzly Bears'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).toEqual(['Sunset Saboteur']);
  });
  it('Shock and a land in hand: the land is played first, so the discard still can\'t be paid; the Bears die', () => {
    let s = scenario(['Mountain', 'Shock', 'Grizzly Bears', 'Forest'], { defs: DEFS, p1: { hand: ['Shock', 'Forest'], battlefield: ['Mountain'] }, p2: { battlefield: ['Sunset Saboteur', 'Grizzly Bears'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).toEqual(['Sunset Saboteur']);
  });
  it('Murder with no creature of its own: Evin (ward, sacrifice a creature) is left alone, the Bears die', () => {
    let s = scenario(['Swamp', 'Murder', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Evin, Waterdeep Opportunist', 'Grizzly Bears'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).toEqual(['Evin, Waterdeep Opportunist']);
  });
  it('a spare card to discard: Shock still goes at Sunset Saboteur and the ward is paid', () => {
    let s = scenario(['Mountain', 'Shock', 'Grizzly Bears', 'Murder'], { defs: DEFS, p1: { hand: ['Shock', 'Murder'], battlefield: ['Mountain'] }, p2: { battlefield: ['Sunset Saboteur'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).toEqual([]);
  });
});
