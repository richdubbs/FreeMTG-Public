/**
 * CR 701.14b, 608.2b: a fight in which one creature is gone or an illegal target does not happen, and the log names the creature that can't fight, why,
 * and the one that is left ("so Hill Giant deals and is dealt no damage").
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { castAuto, find, pass, scenario } from '../m3/scenario';
import { resolveAll, synthetic } from '../m6/face-down/support';

const PREY = synthetic('Test Prey', 'Sorcery', '{G}', "Target creature you control fights target creature you don't control.");
const logOf = (s: GameState): string[] => s.log.map((l) => l.text);

function preyOnGiant(): GameState {
  const s0 = scenario(['Grizzly Bears', 'Hill Giant', 'Unsummon', 'Forest', 'Island'], {
    p1: { hand: ['Test Prey'], battlefield: ['Grizzly Bears', 'Forest'] }, p2: { hand: ['Unsummon'], battlefield: ['Hill Giant', 'Island'] }, defs: [PREY],
  });
  const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p1');
  const giant = find(s0, 'Hill Giant', 'battlefield', 'p2');
  return castAuto(s0, 'Test Prey', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }, { kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] }] });
}

describe('a fight that does not happen names its creatures', () => {
  it('the creature of the caster was returned to hand in response: "Grizzly Bears left the battlefield, so Hill Giant deals and is dealt no damage"', () => {
    let s = pass(preyOnGiant()); // p1 passes, p2 answers with Unsummon on the Bears
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = castAuto(s, 'Unsummon', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    s = resolveAll(s);
    const log = logOf(s);
    expect(log).toContain('No fight happens: Grizzly Bears left the battlefield, so Hill Giant deals and is dealt no damage.');
    expect(s.objects[find(s, 'Hill Giant', 'battlefield', 'p2')]!.damage ?? 0).toBe(0);
  });

  it('the target creature was returned to hand in response: the line names it and the creature left', () => {
    let s = pass(preyOnGiant());
    const giant = find(s, 'Hill Giant', 'battlefield', 'p2');
    s = castAuto(s, 'Unsummon', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] }] });
    s = resolveAll(s);
    expect(logOf(s)).toContain('No fight happens: Hill Giant left the battlefield, so Grizzly Bears deals and is dealt no damage.');
  });
});
