/**
 * CR 708.5, 708.9: the zoom of another player's face-down permanent that the viewer may look at (an effect lets them, Lens of Clarity) says so; "revealed"
 * is only for the reveal of CR 708.9 (the end of the game).
 */
import { fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { lands, putFaceDown, scenario } from '../../../engine/test/m6/face-down/support';

afterEach(() => {
  document.body.innerHTML = '';
});

function zoomOf(s: GameState, id: string): HTMLElement {
  const { container } = render(<GameBoard view={viewFor(s, 'p2')} />);
  fireEvent.mouseEnter(container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!);
  return container.querySelector<HTMLElement>('.zoom:not(.zoom-empty)')!;
}

describe('the zoom of a face-down permanent another player may look at', () => {
  it('while the game runs: "you may look at it", not "revealed"', () => {
    let s = scenario(['Den Protector', 'Swamp'], { p1: { battlefield: lands('Swamp', 1) } });
    let den: string;
    [s, den] = putFaceDown(s, 'p1', 'Den Protector', { by: 'megamorph', profile: 'plain' });
    s = { ...s, objects: { ...s.objects, [den]: { ...s.objects[den]!, revealedTo: ['p2'] } } };
    const zoom = zoomOf(s, den);
    expect(within(zoom).getByText('Face down (you may look at it) (megamorph): Den Protector')).toBeTruthy();
    expect(zoom.textContent).not.toContain('revealed');
  });

  it('at the end of the game: revealed (CR 708.9)', () => {
    let s = scenario(['Den Protector', 'Swamp'], { p1: { battlefield: lands('Swamp', 1) } });
    let den: string;
    [s, den] = putFaceDown(s, 'p1', 'Den Protector', { by: 'megamorph', profile: 'plain' });
    s = { ...s, result: { winner: 'p2', reason: 'test' } };
    expect(within(zoomOf(s, den)).getByText('Face down, revealed (megamorph): Den Protector')).toBeTruthy();
  });
});
