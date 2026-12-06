/**
 * CR 733.2a, 104.3, 704.5a (checked against the 2026-09-25 text): a loop shortcut whose step ends the game before a question the step answered when it was
 * recorded (the player at 0 life loses before the trigger's target is chosen) is not stopped as "fewer decisions than recorded": the step happened, the
 * game is over.
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';
import { card } from '../cloud/r3-cost/support';

const DRAIN = card('Test Drain Idol', 'Artifact', '{0}: Each opponent loses 1 life. You gain 1 life.');
const CHEER = card('Test Cheer Idol', 'Artifact', 'Whenever you gain life, target creature gets +1/+1 until end of turn.');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);

function onePass(opponentByHand = false): GameState {
  let s = scenario([], { stops: { fullControl: false }, defs: [DRAIN, CHEER, BEAR],
    p1: { battlefield: ['Test Drain Idol', 'Test Cheer Idol', 'Test Bear', 'Test Bear'] } });
  s.players.find((p) => p.id === 'p2')!.life = 3;
  if (opponentByHand) (s.players.find((p) => p.id === 'p2')!.stops as { fullControl?: boolean }).fullControl = true; // the opponent's pass is a step of its own
  const idol = find(s, 'Test Drain Idol', 'battlefield');
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === idol)!.action);
  for (let i = 0; i < 10 && s.pending && s.zones.stack.length > 0; i++) {
    s = s.pending.kind === 'priority' ? act(s, { type: 'pass', player: s.pending.player })
      : answer(s, s.pending.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield') }] } : ({ kind: s.pending.kind } as never));
  }
  return s;
}

describe('a loop shortcut whose step wins the game', () => {
  it.each([false, true])('ends with the game over, not one pass early (opponent passes by hand: %s)', (byHand) => {
    let s = onePass(byHand);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(2);
    expect(s.zones.stack).toHaveLength(0);
    s = act(s, { type: 'shortcut', player: 'p1', steps: 2, times: 10 });
    while (s.pending?.kind === 'shortcut') s = answer(s, { kind: 'shortcut' });
    expect(s.log.map((l) => l.text).filter((t) => t.includes('shortcut')).join('\n')).not.toContain('fewer decisions');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBeLessThanOrEqual(0);
    expect(s.result).not.toBeNull();
  });
});
