/**
 * A 3-4 player online game: the host who is out of a game that goes on (CR 800.4a) still runs it on their server, so their screen says to keep FreeMTG
 * open; a guest who is out, and a game that is over, get no such line.
 */
import { act as reactAct, render, screen } from '@testing-library/react';
import type { PlayerId } from '@openmtg/engine';
import type { OnlineStatus } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { RemoteConnection } from '../../src/connection/RemoteConnection';
import { renderGameApp } from '../game-fixtures';
import { fakeLink, flush } from '../online-fakes';
import { concede } from '../../../engine/test/m12/rules/helpers';
import { statusMsg, table, tableStatus, tableViews } from './fixtures';

const KEEP_OPEN = 'You are out of the game, but your FreeMTG server keeps running it for the others: keep FreeMTG open until it ends.';

async function outOfGame(role: 'host' | 'guest', me: PlayerId, extra: Omit<Partial<OnlineStatus>, 'role' | 'me' | 'seats'> = {}) {
  const g = tableViews(3);
  g.set(concede(g.state, me).state);
  const f = fakeLink({ initial: [statusMsg(tableStatus({ role, me, players: table(3, [{ id: me, left: true }]), ...extra })), g.msg(me)] });
  await f.link.connect();
  render(renderGameApp(new RemoteConnection(f.link), { online: f.link }));
  await screen.findByLabelText('Online game');
  await reactAct(flush);
  return f;
}

describe('a player out of a 3-player online game that goes on', () => {
  it('the host is told to keep FreeMTG open, since their server runs the game for the others', async () => {
    await outOfGame('host', 'p1');
    expect(screen.getByText(KEEP_OPEN)).toBeTruthy();
  });

  it('a guest who is out gets no such line (the game does not run on their FreeMTG)', async () => {
    await outOfGame('guest', 'p2');
    expect(screen.queryByText(KEEP_OPEN)).toBeNull();
  });

  it('the host still in the game gets no such line', async () => {
    const g = tableViews(3);
    const f = fakeLink({ initial: [statusMsg(tableStatus({ role: 'host', me: 'p1' })), g.msg('p1')] });
    await f.link.connect();
    render(renderGameApp(new RemoteConnection(f.link), { online: f.link }));
    await screen.findByLabelText('Online game');
    await reactAct(flush);
    expect(screen.queryByText(KEEP_OPEN)).toBeNull();
  });
});
