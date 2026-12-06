/**
 * London mulligan (CR 103.5; cited from memory): a player may mulligan down to a hand of zero cards. The prompt offers it and the answer is accepted; after
 * that the player keeps the empty hand without being asked.
 */
import { describe, expect, it } from 'vitest';
import { createGame, type GameState } from '../../src/index';
import { answer } from '../m3/scenario';
import { compiledDefs } from '../fixtures';

const start = (): GameState => createGame({ seed: 'm', defs: compiledDefs(['Forest']),
  players: [{ name: 'A', deck: Array<string>(40).fill('Forest') }, { name: 'B', deck: Array<string>(40).fill('Forest') }], options: { startingPlayer: 'p1' } } as Parameters<typeof createGame>[0]);

/** A mulligans; B keeps; A puts the cards it must on the bottom; until A is asked again (or nothing more is asked of the mulligans). */
function mulligan(s0: GameState): GameState {
  let s = answer(s0, { kind: 'mulligan', keep: false });
  for (let guard = 0; guard < 10; guard++) {
    const d = s.pending;
    if (d?.kind === 'mulligan' && d.player === 'p2') s = answer(s, { kind: 'mulligan', keep: true });
    else if (d?.kind === 'chooseObjects' && d.player === 'p1') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else break;
  }
  return s;
}

describe('mulligan to zero cards', () => {
  it('the seventh mulligan is accepted and leaves an empty hand', () => {
    let s = start();
    for (let i = 0; i < 6; i++) s = mulligan(s);
    expect(s.pending?.kind).toBe('mulligan');
    expect(s.pending?.player).toBe('p1');
    expect(s.pending?.kind === 'mulligan' ? s.pending.handSize : undefined).toBe(0);
    s = mulligan(s);
    expect(s.zones.hand.p1).toHaveLength(0);
    expect(s.players.find((p) => p.id === 'p1')!.keptHand).toBe(true);
    expect(s.pending?.kind).not.toBe('mulligan'); // A is not asked again
  });
});
