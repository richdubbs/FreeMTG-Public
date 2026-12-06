/**
 * A replay is watched, not played: the board names the perspective's player instead of "you" ("Bob's turn", no "Bob (you)"), a view of no player (Public,
 * All cards) keeps one seat at the bottom instead of turning the table to each active player, and the picker says what the chosen view shows. A live
 * game still says "Your turn".
 */
import { act as reactAct, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createReplayConnection, type ReplayConnection } from '../../../src/connection/ReplayConnection';
import { OPEN, PUBLIC, seat } from '../../../src/replays/viewer/policy';
import { LocalConnection } from '../../../src/connection/LocalConnection';
import { hotSeatConfig, renderGameApp } from '../../game-fixtures';
import { playedGame, replayFileOf, TEST_BUILD, type PlayedGame } from '../../connection/replay-files';

let game: PlayedGame | null = null;
function aGame(): PlayedGame {
  game ??= playedGame({ ...hotSeatConfig('rpl-whose-view', 8), options: { startingLife: 8, skipMulligans: true, startingPlayer: 'p1' } }, 'rpl-whose-view', 400);
  return game;
}

const opened: ReplayConnection[] = [];
afterEach(() => {
  cleanup();
  for (const c of opened.splice(0)) c.controller.dispose();
});

async function open(file: Parameters<typeof createReplayConnection>[0]): Promise<ReplayConnection> {
  const conn = createReplayConnection(file, { engineBuild: TEST_BUILD });
  opened.push(conn);
  await reactAct(() => conn.controller.ready());
  return conn;
}

const centerPlayer = () => document.querySelector('.center-player')?.textContent;
const bottomPanel = () => document.querySelector('.player-panel.panel-bottom')?.getAttribute('data-player-id');

describe('a replay says whose view it is', { timeout: 300_000 }, () => {
  it('watching from a seat names that player: "Bob\'s turn", never "Your turn" or "Bob (you)"', async () => {
    const conn = await open(replayFileOf(aGame(), { agreed: ['p1'] }));
    render(renderGameApp(conn));
    const c = conn.controller;
    await reactAct(() => void c.setPerspective(seat('p2')));
    await reactAct(() => void c.seekTurn(2));
    expect(conn.view().turn.activePlayer).toBe('p2');
    expect(centerPlayer()).toBe("Bob's turn");
    expect(screen.queryByLabelText('Bob (you)')).toBeNull();
    expect(screen.getByLabelText('Bob')).toBeTruthy();
    const rail = screen.getByRole('region', { name: 'Prompt' });
    expect(within(rail).getByText(/^What Bob saw at each moment of the game/)).toBeTruthy();
  });

  it('the Public view keeps one seat at the bottom (the table does not turn at every turn), and the picker says what it shows', async () => {
    const conn = await open(replayFileOf(aGame(), { mode: 'hotseat', agreed: [] }));
    render(renderGameApp(conn));
    const c = conn.controller;
    expect(c.state().perspective).toEqual(PUBLIC);
    const bottoms = new Set<string | null | undefined>();
    for (let t = 1; t <= 4; t++) {
      await reactAct(() => void c.seekTurn(t));
      bottoms.add(bottomPanel());
    }
    expect([...bottoms]).toEqual(['p1']);
    const rail = screen.getByRole('region', { name: 'Prompt' });
    expect(within(rail).getByText('What someone watching the table saw: no hands, libraries or face-down cards.')).toBeTruthy();
  });

  it('All cards says it shows more than anyone saw during the game', async () => {
    const conn = await open(replayFileOf(aGame()));
    render(renderGameApp(conn));
    await reactAct(() => void conn.controller.setPerspective(OPEN));
    const rail = screen.getByRole('region', { name: 'Prompt' });
    expect(within(rail).getByText(/^Every card, also what nobody saw during the game/)).toBeTruthy();
  });

  it('a live game still says "Your turn" and "(you)"', async () => {
    const conn = new LocalConnection({ ...hotSeatConfig('rpl-whose-view-live', 8), options: { startingLife: 8, skipMulligans: true, startingPlayer: 'p1' } }, { seats: ['p1'] });
    render(renderGameApp(conn));
    expect(centerPlayer()).toBe('Your turn');
    expect(screen.getByLabelText('Alice (you)')).toBeTruthy();
  });
});
