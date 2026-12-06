/**
 * Ward when the computer aims its own abilities (CR 702.21a): the mana an activated ability itself costs is not mana left for the ward (CR 601.2c,
 * 601.2h, 602.2b), and a triggered ability that must have a target goes to a creature without ward when the bot can't pay the ward (CR 603.3d).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const BIG_WARD = card({ name: 'Ward Spawn', mana_cost: '{3}{U}', cmc: 4, type_line: 'Creature — Octopus', colors: ['U'], power: '5', toughness: '5', oracle_text: 'Ward {2}' } as never);
const SMALL_WARD = card({ name: 'Small Ward', mana_cost: '{2}{U}', cmc: 3, type_line: 'Creature — Octopus', colors: ['U'], power: '3', toughness: '3', oracle_text: 'Flying, ward {2}' } as never);
const ROD = card({ name: 'Kill Rod', mana_cost: '{1}', cmc: 1, type_line: 'Artifact', oracle_text: '{2}, {T}: Destroy target creature.' } as never);
const KAVU = card({ name: 'Burn Kavu', mana_cost: '{R}', cmc: 1, type_line: 'Creature — Kavu', colors: ['R'], power: '1', toughness: '1',
  oracle_text: 'When this creature enters, it deals 4 damage to target creature.' } as never);
const DEFS = [BIG_WARD, SMALL_WARD, ROD, KAVU];
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

/** The computer (p1) plays its whole turn 1; Bob only passes. */
function computerTurn(s: GameState): GameState {
  for (let n = 0; n < 80 && !s.result && s.turn.number === 1 && s.pending; n++) {
    const d = s.pending; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n) : { type: 'pass', player: d.player }).state;
  }
  return s;
}

describe('ward and the mana an activated ability costs', () => {
  it('"{2}, {T}: Destroy target creature" with two lands: not used on a ward {2} creature', () => {
    let s = scenario(['Swamp'], { defs: DEFS, p1: { battlefield: ['Kill Rod', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Ward Spawn'] } });
    s = computerTurn(s);
    expect(texts(s).some((t) => /activates Kill Rod/.test(t))).toBe(false);
  });
  it('with four lands: used, and the ward is paid', () => {
    let s = scenario(['Swamp'], { defs: DEFS, p1: { battlefield: ['Kill Rod', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Ward Spawn'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Ward Spawn');
  });
});

describe('ward and a triggered ability that must target', () => {
  it('no mana left: the 4 damage goes to Grizzly Bears, not the ward {2} creature', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Burn Kavu'], battlefield: ['Mountain'] }, p2: { battlefield: ['Small Ward', 'Grizzly Bears'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).toEqual(['Small Ward']);
  });
  it('two spare mana: the ward is paid and the flier dies', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { defs: DEFS, p1: { hand: ['Burn Kavu'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Small Ward', 'Grizzly Bears'] } });
    s = computerTurn(s);
    expect(battlefieldNames(s, 'p2')).toEqual(['Grizzly Bears']);
  });
});
