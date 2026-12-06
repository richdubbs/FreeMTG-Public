/**
 * Master Warcraft (CR 508.1b, 724.1): another player chose which of the computer's creatures attack, with placeholder defenders; the computer then chooses
 * what each attacks itself, and its answer is one the engine accepts.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type DeclareAttackersDecision, type GameState } from '@openmtg/engine';
import { answer } from '../../engine/test/m3/scenario';
import { findAll, mpScenario, passUntil } from '../../engine/test/m12/rules/helpers';
import { chooseAction } from '../src/index';

function second(): GameState {
  let s = mpScenario({ players: 3, cards: ['Grizzly Bears'], zones: { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } } });
  s = { ...s, turn: { ...s.turn, attacksBy: 'p2' } };
  s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
  const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
  return answer(s, { kind: 'declareAttackers', attacks: bears.map((id) => ({ attacker: id, defender: 'p2' })) });
}

describe('the computer after Master Warcraft', () => {
  it('answers the "what each attacks" question with every creature and a declaration the engine accepts', () => {
    const s = second();
    const d = s.pending as DeclareAttackersDecision;
    expect(d.allAttack).toBe(true);
    const v = viewFor(s, 'p1');
    const act = chooseAction(v, v.pending!, 'master-warcraft');
    const r = applyAction(s, act as never);
    expect(r.error).toBeUndefined();
    expect(r.state.combat?.attackers.length).toBe(2);
  });
});
