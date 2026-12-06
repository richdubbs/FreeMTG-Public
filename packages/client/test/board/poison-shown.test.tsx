/**
 * Poison counters on a player (CR 122.1f, 704.5c): the disc shows how close the player is to losing ("3/10"), says from three on that corrupted abilities
 * of the player's opponents are on, and the board shows getting poison counters as harm (red, falling sound), not as a buff.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { poisonTitle } from '../../src/board/PlayerPanel';
import { counterGood } from '../../src/board/fx/sounds';
import { ALICE, BOB, editable, playGame } from './fixtures';

const game = playGame(2);

describe('poison counters on a player', () => {
  it('CR 704.5c: the disc reads "3/10" and its tooltip names corrupted from three on', () => {
    const c = game.captured.find((x) => x.turn === 1 && x.view.viewer === ALICE)!;
    const v = editable(c.view);
    v.players.find((p) => p.id === BOB)!.poison = 3;
    render(<GameBoard view={v} />);
    const stat = screen.getByRole('button', { name: 'Poison 3 of 10' });
    expect(stat.textContent).toContain('3/10');
    expect(stat.getAttribute('title')).toMatch(/corrupted/);
    expect(poisonTitle(2)).not.toMatch(/corrupted/);
  });
  it('CR 122.1f: getting poison counters is shown as harm; +1/+1 still as a buff, -1/-1 as harm', () => {
    expect(counterGood('poison', 3)).toBe(false);
    expect(counterGood('poison', -1)).toBe(true);
    expect(counterGood('+1/+1', 1)).toBe(true);
    expect(counterGood('-1/-1', 2)).toBe(false);
  });
});
