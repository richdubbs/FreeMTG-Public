/**
 * Controlling another player (CR 724.5, Mindslaver and the like) in an online game: the controller's screen sends the controlled player's decisions to its
 * server, as the server's own check (`mayActAs`) accepts them; everything else for another player is still refused before it is sent.
 */
import type { GameView, PlayerControlRec } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { HostedConnection } from '../src/connection/HostedConnection';
import { RemoteConnection } from '../src/connection/RemoteConnection';
import { fakeLink, gameViews } from './online-fakes';
import { fakeHosted, gameViews as hostedViews, seatView, tableMsg, welcomeMsg } from './m13/fakes';

const CONTROL: PlayerControlRec = { id: 'pc1', controller: 'p1', player: 'p2', during: 'turn', timestamp: 1, active: true, sourceName: 'Mindslaver' };
const controlling = (view: GameView, recs: PlayerControlRec[] = [CONTROL]): GameView => ({ ...view, playerControl: recs });

async function remote(control: boolean) {
  const g = gameViews('online-control');
  const m = g.msg('p1');
  const f = fakeLink({
    initial: [
      { t: 'status', status: { role: 'host', phase: 'playing', me: 'p1', opponent: 'Gus', opponentConnected: true, warnings: [] } },
      control ? { ...m, view: controlling(m.view) } : m,
    ],
  });
  await f.link.connect();
  return { ...f, conn: new RemoteConnection(f.link) };
}

async function hosted(control: boolean) {
  const h = fakeHosted({ welcome: welcomeMsg({ table: 'T1', seat: 1 }) });
  await h.link.connect();
  h.socket().push(tableMsg({ status: 'playing', seats: [seatView(1, 'Alice'), seatView(2, 'Bob')] }));
  const g = hostedViews();
  const m = g.full('p1');
  h.socket().push(control ? { ...m, view: controlling(m.view) } : m);
  return { ...h, conn: new HostedConnection(h.link) };
}

describe('online control of another player (CR 724.5)', () => {
  it('RemoteConnection: sends the controlled player\'s pass, answer and cancel to the server', async () => {
    const { conn, socket } = await remote(true);
    const p = conn.act({ type: 'pass', player: 'p2' });
    expect(socket().last('act')).toMatchObject({ t: 'act', action: { type: 'pass', player: 'p2' } });
    socket().reply('act');
    expect(await p).toEqual({ ok: true });
    const c = conn.act({ type: 'cancel', player: 'p2' });
    expect(socket().last('act')).toMatchObject({ t: 'act', action: { type: 'cancel', player: 'p2' } });
    socket().reply('act');
    expect(await c).toEqual({ ok: true });
  });

  it('RemoteConnection: never the controlled player\'s concession or stops (CR 724.5b, 104.3a), and nothing for a player not controlled', async () => {
    const { conn, socket } = await remote(true);
    expect(await conn.act({ type: 'concede', player: 'p2' })).toMatchObject({ ok: false, error: { message: /Only your own player/ } });
    expect(await conn.act({ type: 'setStops', player: 'p2', stops: {} as never })).toMatchObject({ ok: false });
    const free = await remote(false);
    expect(await free.conn.act({ type: 'pass', player: 'p2' })).toMatchObject({ ok: false, error: { message: /Only your own player/ } });
    expect(socket().sent.filter((m) => m['t'] === 'act')).toEqual([]);
    expect(free.socket().sent.filter((m) => m['t'] === 'act')).toEqual([]);
  });

  it('RemoteConnection: a record that is not active, or of another controller, lets nothing through', async () => {
    const g = gameViews('online-control-2');
    const m = g.msg('p1');
    for (const recs of [[{ ...CONTROL, active: undefined }], [{ ...CONTROL, controller: 'p3' }]] as PlayerControlRec[][]) {
      const f = fakeLink({ initial: [{ t: 'status', status: { role: 'host', phase: 'playing', me: 'p1', opponent: 'Gus', opponentConnected: true, warnings: [] } }, { ...m, view: controlling(m.view, recs) }] });
      await f.link.connect();
      const conn = new RemoteConnection(f.link);
      expect(await conn.act({ type: 'pass', player: 'p2' })).toMatchObject({ ok: false });
      expect(f.socket().sent.filter((x) => x['t'] === 'act')).toEqual([]);
    }
  });

  it('HostedConnection: the same guard (sends a controlled player\'s pass; refuses their concession and an uncontrolled player\'s action)', async () => {
    const { conn, socket } = await hosted(true);
    void conn.act({ type: 'pass', player: 'p2' });
    expect(socket().all('act')).toHaveLength(1);
    expect(await conn.act({ type: 'concede', player: 'p2' })).toMatchObject({ ok: false, error: { message: /Only your own player/ } });
    const free = await hosted(false);
    expect(await free.conn.act({ type: 'pass', player: 'p2' })).toMatchObject({ ok: false, error: { message: /Only your own player/ } });
    expect(free.socket().all('act')).toHaveLength(0);
  });
});
