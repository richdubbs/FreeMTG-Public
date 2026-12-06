/**
 * 3-4 seat tables on the hosted server are Free-for-All games (CR 800.1, 806): the configuration carries `options.multiplayer`, a listed Commander table
 * of three computer players starts and plays, and a start the engine refuses for its configuration does not send a quick match round the queue again.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { createGame } from '@openmtg/engine';
import { tableConfig } from '../../src/table/config';
import { aiPlayer, createTable, makeRig, preparedDeck, quiet, type Rig } from '../m13-6/harness';

const forests = (n: number) => ({ main: [{ name: 'Forest', count: n }], sideboard: [] });
const commanders = ['Azusa, Lost but Seeking', 'Aeve, Progenitor Ooze', 'Ayumi, the Last Visitor'];
const edh = (c: string) => ({ ...forests(99), commander: [{ name: c, count: 1 }] });

describe('hosted pods: a 3-4 seat table is a multiplayer game', () => {
  it('tableConfig gives 3 and 4 seats options.multiplayer (Free-for-All, attack multiple players) and the engine accepts it; 2 seats stay without', () => {
    for (const n of [2, 3, 4]) {
      const seats = Array.from({ length: n }, (_, i) => {
        const d = preparedDeck([['Forest', 40]]);
        return { seat: (i + 1) as 1 | 2 | 3 | 4, name: `P${i + 1}`, deck: d };
      });
      const { config } = tableConfig('casual', seats, `seed-${n}`);
      if (n === 2) expect(config.options?.multiplayer).toBeUndefined();
      else expect(config.options?.multiplayer).toEqual({ variant: 'freeForAll', attack: 'multiple' });
      expect(() => createGame(config)).not.toThrow();
    }
  });

  let rig: Rig | null = null;
  afterAll(async () => {
    await rig?.close();
  }, 60_000);

  it('the worker refuses a configuration the engine refuses (Duel Commander at three seats) as refused, not as a failure to try again', async () => {
    rig ??= await makeRig({ workers: 1, env: { PODS_ENABLED: 'true' } });
    await rig.store.createGame({ id: 'duel3', format: 'duel', variant: 'duel', seats: 3, source: 'listed', title: 't', passwordHash: null, passwordSalt: null, createdAt: new Date(), seatRows: [] } as never);
    const seats = [1, 2, 3].map((n) => ({ seat: n as 1 | 2 | 3, name: `P${n}`, session: `s${n}`, account: null, deck: preparedDeck([['Forest', 99]]), deckHash: `h${n}` }));
    const r = await rig.runtime.start({ game: 'duel3', format: 'duel', source: 'listed', seats });
    expect(r).toMatchObject({ ok: false, reason: 'refused' });
  }, 60_000);

  it('a listed Commander table of three computer players starts: every seat gets the start and its view, and the game is played on', async () => {
    rig ??= await makeRig({ workers: 1, env: { PODS_ENABLED: 'true' } });
    const ps = [await aiPlayer(rig, 'Ana', 'pod-a'), await aiPlayer(rig, 'Ben', 'pod-b'), await aiPlayer(rig, 'Cyd', 'pod-c')];
    for (const p of ps) p.seat.limit = 30;
    const { table } = await createTable(ps[0]!.browser, { format: 'commander', seats: 3, deck: edh(commanders[0]!) });
    for (const [i, p] of ps.slice(1).entries()) expect(await p.browser.cmd({ t: 'join', table, deck: edh(commanders[i + 1]!) })).toMatchObject({ ok: true });
    for (const p of ps) await p.browser.client.until(() => p.browser.of('start').length === 1, 60_000);
    await quiet(ps, 1_000);
    for (const p of ps) {
      expect(p.browser.of('notice').filter((n) => n.kind === 'tableClosed')).toEqual([]);
      expect(p.seat.view?.players).toHaveLength(3);
      expect(p.seat.refusals).toEqual([]);
    }
    expect(ps.reduce((n, p) => n + p.seat.moves, 0)).toBeGreaterThan(10);
    expect(rig.logger.entries().filter((e) => e['event'] === 'startFailed' && e['game'] === table)).toEqual([]);
  }, 120_000);
});

describe('hosted quick match: a start whose configuration is refused', () => {
  it('takes the players out of the queue with a notice instead of matching them again and again', async () => {
    const { makeMatchRig, enqueue, confirm, rounds } = await import('../m13-9-wiring/rig');
    const r = await makeMatchRig();
    r.matchRuntime.startResult = () => ({ ok: false, reason: 'refused', message: 'The game could not start on the server.' });
    const a = await r.player('Alice');
    const b = await r.player('Bob');
    await enqueue(a);
    await enqueue(b);
    await confirm(a);
    await confirm(b);
    await a.client.until(() => a.of('notice').some((n) => n.kind === 'queueLost'));
    await b.client.until(() => b.of('notice').some((n) => n.kind === 'queueLost'));
    await new Promise((res) => setTimeout(res, 300));
    // the page's waiting room of the match is closed (the browser forgets an unstarted table on tableClosed)
    for (const p of [a, b]) expect(p.of('notice').map((n) => n.kind)).toContain('tableClosed');
    expect(rounds(a)).toBe(1);
    expect(rounds(b)).toBe(1);
    expect(r.service.busy(a.session)).toBe(false);
    expect(r.service.busy(b.session)).toBe(false);
  });
});
