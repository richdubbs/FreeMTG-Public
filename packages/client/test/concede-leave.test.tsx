/**
 * Conceding against the computer: the Victory/Defeat screen across the table tells the player at the screen how they lost (CR 104.3a, 704.5a); the
 * engine's own reason names only the winner ("... is the last player remaining").
 */
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { resultWhy } from '../src/board/GameBoard';
import { passBoth, scenario } from '../../engine/test/m3/scenario';

describe('the result screen says why the player at the screen lost', () => {
  it('a concession: "You conceded" for the loser, the engine reason otherwise', () => {
    const s = applyAction(scenario(['Lightning Bolt']), { type: 'concede', player: 'p1' }).state;
    expect(s.result?.winner).toBe('p2');
    const view = viewFor(s, 'p1');
    expect(resultWhy(view, 'p1')).toBe('You conceded');
    expect(resultWhy(view, null)).toBe(s.result!.reason);
  });

  it('a loss at 0 life names the reason instead of "the last player remaining" (CR 704.5a)', () => {
    const s0: GameState = structuredClone(scenario(['Lightning Bolt']));
    s0.players.find((p) => p.id === 'p1')!.life = 0;
    let s = applyAction(s0, { type: 'pass', player: s0.pending!.player }).state;
    if (!s.result) s = passBoth(s);
    expect(s.result?.winner).toBe('p2');
    expect(resultWhy(viewFor(s, 'p1'), 'p1')).toBe('You lost: you have 0 or less life');
  });
});
