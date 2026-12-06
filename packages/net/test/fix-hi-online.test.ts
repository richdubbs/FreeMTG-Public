/** A 3-4 player online game: a player who loses (a concession here, CR 104.3a, 800.4a) is sent to everyone as having left, the host's UI included. */
import { afterEach, describe, expect, it } from 'vitest';
import { openTable, until, type Table } from './m12/table';

let t: Table | null = null;
afterEach(async () => {
  await t?.close();
  t = null;
});

describe('online 3-4 players: presence after a loss', () => {
  it('a guest who concedes is "left" on the other guests\' list and the host emits table', async () => {
    t = await openTable(3, { host: { gameOptions: { skipMulligans: true } as never } });
    await until(() => t!.host.started, 5000, 'the start');
    const table: unknown[] = [];
    t.host.on('table', (p) => table.push(p));
    const [p2, p3] = t.guests;
    expect((await p2!.guest.act({ type: 'concede', player: 'p2' })).ok).toBe(true);
    expect(t.host.players().find((p) => p.id === 'p2')!.left).toBe(true);
    await until(() => p3!.guest.players.find((p) => p.id === 'p2')?.left === true, 3000, 'p3 sees p2 as left');
    expect(table.length).toBeGreaterThan(0);
  });

  it('the host who concedes is "left" on both guests\' lists', async () => {
    t = await openTable(3, { host: { gameOptions: { skipMulligans: true } as never } });
    await until(() => t!.host.started, 5000, 'the start');
    expect(t.host.act({ type: 'concede', player: 'p1' }).ok).toBe(true);
    for (const g of t.guests) await until(() => g.guest.players.find((p) => p.id === 'p1')?.left === true, 3000, 'the host as left');
  });
});
