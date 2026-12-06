/**
 * The game log names cards: hovering a card name in a log line shows that card in the zoom, as hovering it on the table does. Only cards the viewer can see
 * are hover targets, so a log line never opens a card the viewer may not look at (the opponent's hand, CR 400.2).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { logCardNames } from '../../src/board/GameLog';
import { ALICE, SECRET, playGame } from './fixtures';

describe('card names in the game log', () => {
  const game = playGame(8);
  const last = game.captured[game.captured.length - 1]!;

  it('makes a card name in a line a hover target that shows the card in the zoom', () => {
    const { container } = render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const names = [...container.querySelectorAll<HTMLElement>('.game-log .log-card')];
    const bear = names.find((n) => n.textContent === 'Test Bear');
    expect(bear).toBeDefined();
    expect(screen.queryByLabelText('Card zoom')).toBeNull();
    fireEvent.mouseEnter(bear!);
    expect(screen.getByLabelText('Card zoom')).toBeTruthy();
    fireEvent.mouseLeave(bear!);
    expect(screen.queryByLabelText('Card zoom')).toBeNull();
    // the rest of the line is kept as it was
    expect(bear!.closest('.log-text')!.textContent).toMatch(/Test Bear/);
  });

  it('never makes a hidden card a hover target', () => {
    // Alice's view: Bob's Secret Sphinx is only ever in his hand or library
    const view = [...game.captured].reverse().find((c) => c.view.viewer === ALICE)!.view;
    const { byName } = logCardNames(view);
    expect(byName.has('Forest')).toBe(true);
    for (const id of byName.values()) {
      const o = view.objects[id]!;
      expect(o.zone === 'hand' && o.owner !== view.viewer).toBe(false);
      expect(o.zone).not.toBe('library');
    }
    // a line naming a card the viewer can't see anywhere stays plain text
    const seeded: GameView = { ...view, log: [...view.log, { seq: 99999, turn: view.turn.number, text: `Bob reveals ${SECRET}.` }] };
    const { container } = render(<GameBoard view={seeded} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    expect([...container.querySelectorAll('.log-card')].some((n) => n.textContent === SECRET)).toBe(false);
    expect(byName.has(SECRET)).toBe(false);
  });
});
