/**
 * A long player name on the small life disc: the disc shortens it, and the full name is also written beside the disc, so the two-player board never
 * shows only "🐉🐉🐉..." for the other player.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { isLongName } from '../../src/board/PlayerPanel';
import { ALICE, BOB, editable, playGame } from './fixtures';

const game = playGame(2);
const LONG = '🐉🐉🐉 Zoë Dragonlady Lo';

describe('a long name on the life disc', () => {
  it('counts characters, an emoji as one', () => {
    expect(isLongName('Computer 2')).toBe(false);
    expect(isLongName('🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉')).toBe(false);
    expect(isLongName(LONG)).toBe(true);
  });

  it('the other player\'s long name is written in full beside the disc; a short name is not repeated', () => {
    const c = game.captured.find((x) => x.turn === 1 && x.view.viewer === ALICE)!;
    const v = editable(c.view);
    v.players.find((p) => p.id === BOB)!.name = LONG;
    const { container } = render(<GameBoard view={v} />);
    const bob = container.querySelector(`.player-panel[data-player-id="${BOB}"]`)!;
    expect(bob.querySelector('.player-name')!.className).toContain('is-long');
    expect(bob.querySelector('.player-fullname')!.textContent).toBe(LONG);
    const alice = container.querySelector(`.player-panel[data-player-id="${ALICE}"]`)!;
    expect(alice.querySelector('.player-name')!.className).not.toContain('is-long');
    expect(alice.querySelector('.player-fullname')).toBeNull();
  });

  it('your own long name says "(you)" beside the disc', () => {
    const c = game.captured.find((x) => x.turn === 1 && x.view.viewer === ALICE)!;
    const v = editable(c.view);
    v.players.find((p) => p.id === ALICE)!.name = LONG;
    const { container } = render(<GameBoard view={v} />);
    expect(container.querySelector(`.player-panel[data-player-id="${ALICE}"] .player-fullname`)!.textContent).toBe(`${LONG} (you)`);
  });
});
