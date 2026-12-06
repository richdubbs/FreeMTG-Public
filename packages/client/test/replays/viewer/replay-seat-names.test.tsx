/**
 * A 3-4 player replay on the shared table: nobody sits at the screen, so the watched player's name plate says their name, not "(you)", and its button
 * says "Alice's seat". A live game still says "Alice (you)" and "Your seat".
 */
import { render, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../../src/board';
import { tableState, viewOf } from '../../m12-board/fixtures';

const plate = (c: HTMLElement, id: string) => c.querySelector<HTMLElement>(`.seat-plate[data-player-id="${id}"]`)!;

describe('the shared table in a replay names the watched seat', () => {
  it('no "(you)" and no "Your seat" when watching', () => {
    const { container } = render(<GameBoard view={viewOf(tableState(4), 'p1')} tableLayout="shared" seats={[]} />);
    const own = plate(container, 'p1');
    expect(own.textContent).toMatch(/Alice/);
    expect(own.textContent).not.toMatch(/\(you\)/);
    expect(within(own).getByRole('button').getAttribute('aria-label')).toBe("Alice's seat (key 1)");
  });

  it('a live game keeps "(you)" and "Your seat"', () => {
    const { container } = render(<GameBoard view={viewOf(tableState(4), 'p1')} tableLayout="shared" />);
    const own = plate(container, 'p1');
    expect(own.textContent).toMatch(/Alice \(you\)/);
    expect(within(own).getByRole('button').getAttribute('aria-label')).toBe('Your seat (key 1)');
  });
});
