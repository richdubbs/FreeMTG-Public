/**
 * edh-h-48: the round's reading played through the engine with a synthetic card (invented name, design 6.10). Alice (p1) controls the trigger, Bob (p2) the defender.
 * CR cites from memory: unverified.
 *   CR 508.1d, 509.1c, 506.4   "At the beginning of each combat, up to one target creature attacks or blocks this combat if able and up to one target creature can't attack or block
 *                               this combat." (Boros Battleshaper)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, find, pass, reject, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const SHAPER = card('Test Shaper', 'Creature — Goblin', "At the beginning of each combat, up to one target creature attacks or blocks this combat if able and up to one target creature can't attack or block this combat.", ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);

/** Passes until the declare attackers decision of p1, answering the trigger's targets with `first` (must attack) and `second` (can't attack or block) on the way. */
function toAttack(first: 'Test Bear' | null, second: 'Test Ogre' | null): GameState {
  const s0 = scenario([], { defs: [SHAPER, BEAR, OGRE], p1: { battlefield: ['Test Shaper', 'Test Bear', 'Test Ogre'] } });
  const idOf = (s: GameState, n: string) => find(s, n, 'battlefield', 'p1');
  let s = s0;
  const wanted = [first, second];
  let asked = 0;
  for (let i = 0; i < 80 && !(s.pending?.kind === 'declareAttackers'); i++) {
    if (s.pending?.kind === 'chooseTargets') {
      const n = wanted[asked++] ?? null;
      s = answer(s, { kind: 'chooseTargets', targets: n === null ? [] : [{ kind: 'object' as const, id: idOf(s, n) }] } as never);
    } else s = pass(s);
  }
  if (s.pending?.kind !== 'declareAttackers') throw new Error('never reached the declare attackers decision');
  return s;
}

describe('CR 508.1d, 509.1c, 506.4: the two targets and their effects', () => {
  it('is full', () => expect(full(SHAPER)).toBe(true));
  it('the first target must attack if able: not declaring it is illegal; declaring it is fine', () => {
    const s = toAttack('Test Bear', 'Test Ogre');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
    expect(reject(s, { kind: 'declareAttackers', attacks: [] } as never).message).toBeTruthy();
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p2' }] } as never)).not.toThrow();
    // the second target can't attack
    expect(reject(s, { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p2' }, { attacker: ogre, defender: 'p2' }] } as never).message).toBeTruthy();
  });
  it('negative: with no target chosen (up to one) nothing is required; a creature that is neither target may attack freely', () => {
    const s = toAttack(null, null);
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [] } as never)).not.toThrow();
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [{ attacker: ogre, defender: 'p2' }] } as never)).not.toThrow();
  });
});
