/** A-44: a very large mana pool does not crash an activation that adds mana (Doubling Cube with 800,000 mana). */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { tweak } from '../../m4/helpers';
import { act, find, scenario } from '../../m3/scenario';

describe('A-44: Doubling Cube on a huge pool', () => {
  it('doubles 800,000 mana without overflowing the call stack', { timeout: 60_000 }, () => {
    let s = scenario(['Doubling Cube'], { p1: { battlefield: ['Doubling Cube'] } });
    s = tweak(s, (t) => { for (let i = 0; i < 800_000; i++) t.players[0]!.manaPool.push({ type: 'G' } as never); });
    const cube = find(s, 'Doubling Cube', 'battlefield');
    const la = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === cube)!;
    let t: GameState = act(s, la.action);
    while (t.pending?.kind === 'payCost') t = act(t, { type: 'answer', player: 'p1', decisionId: t.pending.id, answer: { kind: 'payCost', auto: true } });
    expect(t.players[0]!.manaPool.length).toBe(800_000 - 3 + (800_000 - 3));
  });
});
