/**
 * Screen-reader names of a player's numbers: an aria-label on a plain span is not read, so the life total, poison, hand and library counts carry the img
 * role and read "Life 20", not a bare "20" (CR 119, 122.1f, 401.3, 402).
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { cardCount } from '../../src/board/model';
import { ALICE, BOB, editable, playGame } from './fixtures';

const game = playGame(2);

describe('player numbers have spoken names', () => {
  it('CR 119, 122.1f, 401.3, 402: life, hand and library counts are named images; poison is a named button (pressed, it explains itself)', () => {
    const c = game.captured.find((x) => x.turn === 1 && x.view.viewer === ALICE)!;
    const v = editable(c.view);
    v.players.find((p) => p.id === BOB)!.poison = 3;
    render(<GameBoard view={v} />);
    expect(screen.getAllByRole('img', { name: 'Life 20' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Poison 3 of 10' })).toBeTruthy();
    const bob = screen.getByRole('region', { name: 'Bob' });
    expect(within(bob).getByRole('img', { name: 'Life 20' })).toBeTruthy();
    expect(screen.getAllByRole('img', { name: `Hand: ${cardCount(v.zones.hand[BOB]!.length)}` }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('img', { name: `Library: ${cardCount(v.zones.library[BOB]!.length)}` }).length).toBeGreaterThan(0);
  });
});
