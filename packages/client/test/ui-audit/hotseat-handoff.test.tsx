/** Hot-seat hand-offs: nothing of the previous player's hidden information is on screen for the player the device was passed to (CR 400.2). */
import { act, render } from '@testing-library/react';
import { HIDDEN_DEF, type GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { ALICE, editable, playGame } from '../board/fixtures';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { smallConfig } from '../helpers';

function hiddenHand(view: GameView, player: string): boolean {
  return (view.zones.hand[player] ?? []).every((id) => view.objects[id]!.defId === HIDDEN_DEF);
}

describe('hot-seat hand-off', () => {
  it('a concession made from the pass cover ends the game without showing the previous player hand', async () => {
    const conn = new LocalConnection(smallConfig('cover-concede', { options: { skipMulligans: true, startingPlayer: 'p1' } }));
    conn.acceptHandoff();
    expect(conn.view().viewer).toBe('p1');
    // p1 passes priority: the screen goes to p2 behind the cover.
    expect((await conn.act({ type: 'pass', player: 'p1' })).ok).toBe(true);
    expect(conn.handoff()).toBe('p2');
    // p2, now holding the device, concedes from the cover (CR 104.3a).
    expect((await conn.act({ type: 'concede', player: 'p2' })).ok).toBe(true);
    const v = conn.view();
    expect(v.result).not.toBeNull();
    expect(v.viewer).toBeNull();
    expect(hiddenHand(v, 'p1')).toBe(true);
    expect(hiddenHand(v, 'p2')).toBe(true);
  });

  it('a concession made with no cover up keeps the player on screen', async () => {
    const conn = new LocalConnection(smallConfig('plain-concede', { options: { skipMulligans: true, startingPlayer: 'p1' } }));
    conn.acceptHandoff();
    expect((await conn.act({ type: 'concede', player: 'p2' })).ok).toBe(true);
    expect(conn.view().viewer).toBe('p1');
  });

  it('the hand order a player arranged is kept by the screen, so it comes back after the board was gone under the pass cover', () => {
    const game = playGame(3);
    const c = game.captured.find((x) => x.turn === 3 && x.step === 'main1' && x.view.viewer === ALICE)!;
    const kept = new Map<string, string[]>();
    const first = render(<GameBoard view={editable(c.view)} handOrders={kept} />);
    const order = (root: HTMLElement) => [...root.querySelectorAll('.hand-own > .hand-card [data-object-id]')].map((e) => e.getAttribute('data-object-id'));
    const before = order(first.container);
    expect(before.length).toBeGreaterThan(2);
    const card = first.container.querySelector<HTMLElement>('.hand-own > .hand-card .board-card')!;
    const at = (x: number, y: number) => ({ bubbles: true, button: 0, buttons: 1, clientX: x, clientY: y });
    act(() => {
      card.dispatchEvent(new MouseEvent('pointerdown', at(0, 10)));
      window.dispatchEvent(new MouseEvent('pointermove', at(400, 10)));
      window.dispatchEvent(new MouseEvent('pointerup', at(400, 10)));
    });
    const arranged = [...before.slice(1), before[0]];
    expect(order(first.container)).toEqual(arranged);
    // The pass cover replaces the board; the next time the player sits down a new board is drawn.
    first.unmount();
    const again = render(<GameBoard view={editable(c.view)} handOrders={kept} />);
    expect(order(again.container)).toEqual(arranged);
  });
});
