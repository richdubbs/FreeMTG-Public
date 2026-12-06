/**
 * The log line of "a source of your choice" (CR 608.2d, 609.7a): with another player's object of the same name on the battlefield, the line says whose
 * object was chosen ("Alice chooses Raging Goblin (Bob's)."); with no such twin it is the bare name, as before.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/types/state';
import { act, answer, find, findAll, legal, scenario } from '../../m3/scenario';

function circle(p1Goblin: boolean, pickOwn: boolean): GameState {
  let s = scenario(['Circle of Protection: Red', 'Raging Goblin', 'Plains'], {
    p1: { battlefield: ['Circle of Protection: Red', 'Plains', ...(p1Goblin ? ['Raging Goblin'] : [])] },
    p2: { battlefield: ['Raging Goblin'] },
  });
  const cop = find(s, 'Circle of Protection: Red', 'battlefield', 'p1');
  const a = legal(s, 'p1', 'activate').find((x) => x.object === cop)!;
  s = act(s, a.action);
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'pass', player: 'p2' });
  const goblins = findAll(s, 'Raging Goblin', 'battlefield');
  const pick = goblins.find((id) => s.objects[id]!.controller === (pickOwn ? 'p1' : 'p2'))!;
  const d = s.pending!;
  if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [pick] });
  else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: pick }] });
  else if (goblins.length > 1) throw new Error(`unexpected decision ${d.kind}`); // one candidate: chosen without a question
  return s;
}
const lines = (s: GameState): string[] => s.log.map((l) => l.text).filter((t) => /^Alice chooses /.test(t));

describe('"a source of your choice": the choice line says whose object it is when another player has one of that name', () => {
  it("Bob's Goblin chosen while Alice has one too: \"Alice chooses Raging Goblin (Bob's).\"", () => {
    expect(lines(circle(true, false))).toEqual(["Alice chooses Raging Goblin (Bob's)."]);
  });
  it("Alice's own Goblin chosen: \"(Alice's)\"", () => {
    expect(lines(circle(true, true))).toEqual(["Alice chooses Raging Goblin (Alice's)."]);
  });
  it('only one Goblin on the battlefield: the bare name', () => {
    expect(lines(circle(false, false))).toEqual(['Alice chooses Raging Goblin.']);
  });
});
