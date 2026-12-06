/** A greyed-out Undo says why (nothing played yet, an action that can never be taken back, the other player acted since). */
import { fireEvent, render, screen } from '@testing-library/react';
import { GameSession } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { fallback } from '../../src/game/computer';
import { GameBar } from '../../src/game/GameBar';
import { smallConfig } from '../helpers';

const opts = { options: { skipMulligans: true, startingPlayer: 'p1' as const } };

describe('Undo says why it is unavailable', () => {
  it('nothing played yet, then undo possible (no reason), then the other player acted', async () => {
    const conn = new LocalConnection(smallConfig('undo-why-1', opts));
    conn.acceptHandoff();
    expect(conn.canUndo()).toBe(false);
    expect(conn.undoBlocked()).toBe('Nothing to take back yet.');
    expect((await conn.act({ type: 'pass', player: 'p1' })).ok).toBe(true);
    // During the hand-off the cover shows no Undo: nothing to explain.
    expect(conn.handoff()).toBe('p2');
    expect(conn.undoBlocked()).toBeNull();
    conn.acceptHandoff();
    expect(conn.canUndo()).toBe(false);
    expect(conn.undoBlocked()).toMatch(/^Can't take back: Alice acted after you/);
  });

  it('an action that moved a card from a library stays, and the reason names it', async () => {
    const cfg = smallConfig('undo-why-2', opts);
    // Bob keeps the default stops, so the engine passes for him and Alice is on screen all along.
    const conn = new LocalConnection({ ...cfg, players: [cfg.players[0]!, { name: 'Bob', deck: cfg.players[1]!.deck }] });
    conn.acceptHandoff();
    while (conn.view().turn.number < 3 || conn.view().turn.step !== 'main1') {
      if (conn.handoff()) conn.acceptHandoff();
      const r = await conn.act(fallback(conn.view().pending!)!);
      expect(r.ok, r.ok ? '' : r.error.message).toBe(true);
    }
    if (conn.handoff()) conn.acceptHandoff();
    if (!conn.canUndo()) expect(conn.undoBlocked()).toMatch(/^Can't take back: .*(library|acted after you)/);
    // Undo back to the floor: the last thing that can't be taken back is the draw.
    while (conn.canUndo()) {
      expect(conn.undoBlocked()).toBeNull();
      conn.undo();
    }
    expect(conn.undoBlocked()).toMatch(/Can't take back: Cards moved to or from a library \(CR 734\.1/);
  });

  it('a restored game says its earlier actions stay', async () => {
    const conn = new LocalConnection(smallConfig('undo-why-3', opts));
    conn.acceptHandoff();
    expect((await conn.act({ type: 'setStops', player: 'p1', stops: { ...conn.session.state.players[0]!.stops } })).ok).toBe(true);
    const restored = new LocalConnection(GameSession.fromJSON(JSON.parse(JSON.stringify(conn.save()))));
    restored.acceptHandoff();
    expect(restored.undoBlocked()).toMatch(/loaded from a save/);
  });

  it('a greyed-out Undo opens the reason as visible text when clicked; a usable one runs and has no hover text', () => {
    const conn = new LocalConnection(smallConfig('undo-why-4', opts));
    conn.acceptHandoff();
    let ran = 0;
    const bar = (can: boolean, blocked: string | null) => (
      <GameBar view={conn.view()} undo={{ available: true, can, run: () => void ran++, blocked }} concedable={['p1']} onConcede={() => {}} onLeave={() => {}} onSettings={() => {}} onAbout={() => {}} />
    );
    const reason = "Can't take back: Bob saw hidden cards (CR 734.1, CR 400.2).";
    const r = render(bar(false, reason));
    const b = screen.getByRole('button', { name: 'Undo' });
    expect(b.getAttribute('aria-disabled')).toBe('true');
    expect(b.hasAttribute('title')).toBe(false);
    expect(b.getAttribute('aria-description')).toBe(reason);
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(b);
    expect(ran).toBe(0);
    expect(b.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('note').textContent).toContain(reason);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(b);
    r.rerender(bar(true, null));
    expect(screen.queryByRole('note')).toBeNull();
    const usable = screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement;
    expect(usable.disabled).toBe(false);
    expect(usable.hasAttribute('aria-disabled')).toBe(false);
    expect(usable.hasAttribute('title')).toBe(false);
    fireEvent.click(usable);
    expect(ran).toBe(1);
    // No reason (a finished game): plainly disabled.
    r.rerender(bar(false, null));
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
