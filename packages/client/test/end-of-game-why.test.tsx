/**
 * The result across the table (the big Victory / Defeat / "Alice wins" screen and the small result line) says why a two-player game ended, not only who is
 * left: who lost and how (CR 704.5a-b, 104.3a, 104.4a). Real engine states.
 */
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { resultWhy } from '../src/game/labels';
import { passBoth, scenario } from '../../engine/test/m3/scenario';

function ended(mut: (s: GameState) => void): GameState {
  const s = structuredClone(scenario(['Lightning Bolt']));
  mut(s);
  let next = applyAction(s, { type: 'pass', player: s.pending!.player }).state;
  if (!next.result) next = passBoth(next);
  expect(next.result).not.toBeNull();
  return next;
}
const why = (s: GameState) => resultWhy(viewFor(s, 'p1'), s.result!);

describe('the result across the table says why the game ended', () => {
  it('0 life names the loser and the reason, not "the last player remaining"', () => {
    const s = ended((g) => void (g.players[1]!.life = 0));
    expect(s.result!.reason).toBe('Alice is the last player remaining');
    expect(why(s)).toBe('Bob has 0 or less life');
  });

  it('an empty library', () => {
    expect(why(ended((g) => void (g.players[1]!.drewFromEmptyLibrary = true)))).toBe('Bob attempted to draw from an empty library');
  });

  it('a concession', () => {
    const s = applyAction(scenario(['Lightning Bolt']), { type: 'concede', player: 'p2' }).state;
    expect(why(s)).toBe('Bob conceded');
  });

  it('a draw names both losses', () => {
    const s = ended((g) => {
      g.players[0]!.life = 0;
      g.players[1]!.life = 0;
    });
    expect(why(s)).toBe('both players lost at once: Alice has 0 or less life; Bob has 0 or less life');
  });

  it('a win by an effect keeps the engine reason', () => {
    const s = ended((g) => void (g.players[1]!.life = 0));
    expect(resultWhy(viewFor(s, 'p1'), { winner: 'p1', reason: "Alice wins by Thassa's Oracle's effect" })).toBe("Alice wins by Thassa's Oracle's effect");
  });
});
