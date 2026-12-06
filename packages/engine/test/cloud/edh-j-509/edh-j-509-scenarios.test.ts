/**
 * edh-j-509: Johan played through the engine with synthetic cards (invented names, design 6.10).
 *   CR 508.1f, 702.20b, 611.2a, 508.1c  "At the beginning of combat on your turn, you may have ~ gain "~ can't attack" until end of combat. If you do, attacking doesn't cause creatures you
 *                                       control to tap this combat if ~ is untapped." (Johan)
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../r3-cost/support';

const JOHAN = card('Test Johan', 'Legendary Creature — Human Wizard', 'At the beginning of combat on your turn, you may have Test Johan gain "Test Johan can\'t attack" until end of combat. If you do, attacking doesn\'t cause creatures you control to tap this combat if Test Johan is untapped.', '{0}', ['3', '3']);
const BEAR = card('Test Johan Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Johan Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
const GUARD = card('Test Johan Guard', 'Creature — Soldier', '', '{0}', ['1', '1']);

function board(johanTapped = false): GameState {
  return scenario([], { defs: [JOHAN, BEAR, OGRE, GUARD], p1: { battlefield: [johanTapped ? { name: 'Test Johan', tapped: true } : 'Test Johan', 'Test Johan Bear', 'Test Johan Ogre'] }, p2: { battlefield: ['Test Johan Guard'] } });
}

/** Pass until the declare attackers decision, answering the "you may" with `yes` and resolving the trigger. */
function toAttackers(s0: GameState, yes: boolean): GameState {
  let s = s0;
  for (let i = 0; i < 80 && s.pending?.kind !== 'declareAttackers'; i++) {
    const p = s.pending!;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
    else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${p.kind}`);
  }
  return s;
}
const tapped = (s: GameState, name: string): boolean => s.objects[find(s, name, 'battlefield', 'p1')]!.tapped;
const attack = (s: GameState, names: string[]): GameState => answer(s, { kind: 'declareAttackers', attacks: names.map((n) => ({ attacker: find(s, n, 'battlefield', 'p1') as ObjectId, defender: 'p2' })) });

describe('CR 508.1f, 611.2a: Johan\'s combat trigger', () => {
  it('is full', () => expect(full(JOHAN), JSON.stringify(JOHAN.automation)).toBe(true));
  it('you accept: the other creatures attack without tapping, and Johan cannot attack', () => {
    const s = toAttackers(board(), true);
    const johan = find(s, 'Test Johan', 'battlefield', 'p1');
    expect(() => attack(s, ['Test Johan'])).toThrow();
    const a = attack(s, ['Test Johan Bear', 'Test Johan Ogre']);
        expect(tapped(a, 'Test Johan Bear')).toBe(false);
    expect(tapped(a, 'Test Johan Ogre')).toBe(false);
    expect(tapped(a, 'Test Johan')).toBe(false);
    expect(johan).toBeDefined();
  });
  it('negative: you decline: Johan can attack and attackers tap as usual', () => {
    const s = toAttackers(board(), false);
    const a = attack(s, ['Test Johan', 'Test Johan Bear']);
    expect(tapped(a, 'Test Johan Bear')).toBe(true);
    expect(tapped(a, 'Test Johan')).toBe(true);
  });
  it('negative: Johan is tapped when attackers are declared: the creatures tap as usual', () => {
    const s = toAttackers(board(true), true);
    const a = attack(s, ['Test Johan Bear']);
    expect(tapped(a, 'Test Johan Bear')).toBe(true);
  });
});
