/**
 * CR 733.2c, docs/design/shortcuts.md 5.3: a shortcut of a loop that runs out of a resource ends after the last pass that can be
 * made: that pass goes the same way even when, with nothing left to do, the game then moves on to another step and asks a question there (declare attackers);
 * the pass stays applied, the question stays open. Real cards from the fixture: Shivan Dragon, Mountain, Grizzly Bears.
 */
import { describe, expect, it } from 'vitest';
import { getChars, legalActions, type GameState } from '../../../src/index';
import { act, answer, find, findAll, scenario } from '../../m3/scenario';

function pumped(): { s: GameState; dragon: string } {
  let s = scenario(['Shivan Dragon', 'Mountain', 'Grizzly Bears'], { stops: { fullControl: false },
    p1: { battlefield: ['Shivan Dragon', ...Array(6).fill('Mountain')] }, p2: { battlefield: ['Grizzly Bears'] } });
  const dragon = find(s, 'Shivan Dragon', 'battlefield');
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === dragon)!.action);
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return { s, dragon };
}

describe('CR 733.2c: a mana-limited loop shortcut makes its last affordable pass', () => {
  it('Shivan Dragon with 6 Mountains, "repeat 1000 times": every Mountain is used, 11/5, the declare attackers question is open', () => {
    const p = pumped();
    expect(Number(getChars(p.s, p.dragon).power)).toBe(6);
    let s = act(p.s, { type: 'shortcut', player: 'p1', steps: 1, times: 1000 });
    s = answer(s, { kind: 'shortcut' });
    expect(findAll(s, 'Mountain', 'battlefield').filter((m) => !s.objects[m]!.tapped)).toHaveLength(0);
    expect(Number(getChars(s, p.dragon).power)).toBe(11);
    const log = s.log.map((l) => l.text);
    expect(log.some((l) => l.includes('the loop no longer goes the same way'))).toBe(false);
    expect(log.some((l) => l.startsWith('The shortcut ends during pass 5, step 1: the turn moved on') && l.includes('(5 passes done in full)'))).toBe(true);
    expect(s.pending?.kind).toBe('declareAttackers');
    // the question is answered as any other: the game goes on (to the end of the turn, the pumps wear off), the summary stays in the log once
    s = answer(s, { kind: 'declareAttackers', attacks: [] });
    expect(s.log.filter((l) => l.text.startsWith('The shortcut ends during pass 5'))).toHaveLength(1);
  });
  it('a shortcut that ends inside the step is unchanged: 3 times gives 9/5 with Alice holding priority', () => {
    const p = pumped();
    let s = act(p.s, { type: 'shortcut', player: 'p1', steps: 1, times: 3 });
    s = answer(s, { kind: 'shortcut' });
    expect(Number(getChars(s, p.dragon).power)).toBe(9);
    expect(s.pending?.kind).toBe('priority');
  });
});
