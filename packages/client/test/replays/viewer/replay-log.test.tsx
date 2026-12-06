/**
 * The log while a replay is watched: Esc with the log open closes the log and stays in the replay (a second Esc leaves), and the log's key names the
 * watched player's lines instead of "Your lines" (nobody plays in a replay).
 */
import { act as reactAct, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createReplayConnection, type ReplayConnection } from '../../../src/connection/ReplayConnection';
import { hotSeatConfig, renderGameApp } from '../../game-fixtures';
import { playedGame, replayFileOf, TEST_BUILD } from '../../connection/replay-files';

const opened: ReplayConnection[] = [];
afterEach(() => {
  for (const c of opened.splice(0)) c.controller.dispose();
  cleanup();
});

async function open(): Promise<ReplayConnection> {
  const g = playedGame({ ...hotSeatConfig('replay-log', 8), options: { startingLife: 8, skipMulligans: true, startingPlayer: 'p1' } }, 'replay-log', 120);
  const conn = createReplayConnection(replayFileOf(g), { engineBuild: TEST_BUILD });
  opened.push(conn);
  await reactAct(() => conn.controller.ready());
  return conn;
}

describe('the log in a replay', { timeout: 300_000 }, () => {
  it('Esc closes the open log and stays in the replay; the next Esc leaves', async () => {
    const conn = await open();
    render(renderGameApp(conn));
    await reactAct(() => void conn.controller.seek(conn.controller.state().last));
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const log = screen.getByRole('region', { name: 'Game log' });
    await reactAct(() => void fireEvent.keyDown(log, { key: 'Escape' }));
    expect(screen.queryByRole('region', { name: 'Game log' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Replay controls' })).toBeTruthy();
    await reactAct(() => void fireEvent.keyDown(document.body, { key: 'Escape' }));
    expect(screen.getByTestId('route').textContent).toBe('home');
  });

  it("the log's key names the watched player's lines, not \"Your lines\"", async () => {
    const conn = await open();
    render(renderGameApp(conn));
    await reactAct(() => void conn.controller.seek(conn.controller.state().last));
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const legend = screen.getByRole('region', { name: 'Game log' }).querySelector('.log-legend')!;
    expect(legend.textContent).toMatch(/Alice's lines/);
    expect(legend.textContent).not.toMatch(/Your lines/);
  });
});
