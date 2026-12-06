/** The notice that took this page's unstarted table away is kept to show at the form, until the player goes on. */
import { describe, expect, it } from 'vitest';
import { fakeHosted, flush, seatView, tableMsg, welcomeMsg } from '../m13/fakes';

async function atTable(source: 'listed' | 'matched', confirmed: boolean) {
  const h = fakeHosted({ welcome: welcomeMsg({ table: 'T1', seat: 2 }) });
  await h.link.connect();
  await flush();
  h.socket().push(tableMsg({ source, status: 'readyCheck', you: 2, creator: source === 'matched' ? null : 1, seats: [seatView(1, 'Sol'), seatView(2, 'Rae')] }));
  h.socket().push({ t: 'readyCheck', start: 'S1', deadlineAt: Date.now() + 30_000, players: [{ seat: 1, name: 'Sol', ready: true }, { seat: 2, name: 'Rae', ready: confirmed }] });
  return h;
}

describe('the notice of a lost table', () => {
  it('is kept for a seat the ready check stood up, and dropped once the player queues', async () => {
    const h = await atTable('listed', false);
    h.socket().push({ t: 'notice', kind: 'readyCheckFailed', text: 'You did not confirm in time: you left the table.' });
    expect(h.link.table()).toBeNull();
    expect(h.link.leftTable()?.text).toBe('You did not confirm in time: you left the table.');
    void h.link.command({ t: 'queue', format: 'casual', size: 2, deck: { name: 'D', main: [], side: [] } } as never);
    await flush();
    expect(h.link.leftTable()).toBeNull();
  });

  it('is kept for a matched seat that did not confirm (it left the queue)', async () => {
    const h = await atTable('matched', false);
    h.socket().push({ t: 'notice', kind: 'readyCheckFailed', text: 'You did not confirm in time: you left the queue.' });
    expect(h.link.table()).toBeNull();
    expect(h.link.leftTable()?.text).toBe('You did not confirm in time: you left the queue.');
  });

  it('is not kept for a matched seat that confirmed (it is back in the queue)', async () => {
    const h = await atTable('matched', true);
    h.socket().push({ t: 'notice', kind: 'readyCheckFailed', text: 'Not every player confirmed in time: you are back in the queue.' });
    expect(h.link.leftTable()).toBeNull();
  });

  it('is cleared by the player leaving on purpose', async () => {
    const h = await atTable('listed', true);
    void h.link.leave();
    await flush();
    h.socket().reply('leave', { ok: true });
    await flush();
    expect(h.link.leftTable()).toBeNull();
  });
});
