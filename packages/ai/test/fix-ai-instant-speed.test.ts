/**
 * Removal at instant speed in the opponent's declare attackers step (CR 508.8): an attacker that one of the computer's untapped creatures blocks, kills and
 * survives is left to that block (CR 509.1a, 510.1); the removal is kept for an attacker no block stops.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const MURDER = card({ name: 'Murder', mana_cost: '{1}{B}{B}', cmc: 3, type_line: 'Instant', colors: ['B'], oracle_text: 'Destroy target creature.' });
const BOLT = card({ name: 'Lightning Bolt', mana_cost: '{R}', cmc: 1, type_line: 'Instant', colors: ['R'], oracle_text: 'Lightning Bolt deals 3 damage to any target.' });
const DEFS = [MURDER, BOLT];

/** p2 = the computer; p1 attacks with every creature it can and otherwise passes. Runs through p1's turn 1. */
function attackTurn(s: GameState): GameState {
  for (let n = 0; n < 400 && !s.result && s.turn.number <= 1; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    let a: Action = d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
    if (d.player === 'p1' && d.kind === 'declareAttackers') {
      a = { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c) => ({ attacker: c.id, defender: c.defenders[0]! })) } } as Action;
    }
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}
const inHand = (s: GameState, name: string): boolean => s.zones.hand.p2!.some((id) => s.objects[id]!.defId === name);
const onField = (s: GameState, name: string, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p).length;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('removal on an attacker the computer blocks for free', () => {
  for (const [spell, lands] of [['Murder', ['Swamp', 'Swamp', 'Swamp']], ['Lightning Bolt', ['Mountain']]] as const) {
    it(`Grizzly Bears attacks into Hill Giant: ${spell} is kept and Hill Giant blocks and kills it`, () => {
      const s = attackTurn(scenario(['Swamp', 'Mountain', 'Grizzly Bears', 'Hill Giant'], { defs: DEFS, p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: [spell], battlefield: [...lands, 'Hill Giant'] } }));
      expect(inHand(s, spell)).toBe(true);
      expect(onField(s, 'Grizzly Bears', 'p1')).toBe(0);
      expect(onField(s, 'Hill Giant', 'p2')).toBe(1);
      expect(lifeOf(s, 'p2')).toBe(20);
    });
  }
  it('Grizzly Bears attacks and the computer has no creature: Murder kills it', () => {
    const s = attackTurn(scenario(['Swamp', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } }));
    expect(inHand(s, 'Murder')).toBe(false);
    expect(onField(s, 'Grizzly Bears', 'p1')).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Hill Giant attacks into Grizzly Bears (no free block): Murder kills it', () => {
    const s = attackTurn(scenario(['Swamp', 'Grizzly Bears', 'Hill Giant'], { defs: DEFS, p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Grizzly Bears'] } }));
    expect(inHand(s, 'Murder')).toBe(false);
    expect(onField(s, 'Hill Giant', 'p1')).toBe(0);
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(1);
  });
  it('two Grizzly Bears attack into one Hill Giant: one is blocked for free, Murder takes the other', () => {
    const s = attackTurn(scenario(['Swamp', 'Grizzly Bears', 'Hill Giant'], { defs: DEFS, p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Hill Giant'] } }));
    expect(inHand(s, 'Murder')).toBe(false);
    expect(onField(s, 'Grizzly Bears', 'p1')).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});
