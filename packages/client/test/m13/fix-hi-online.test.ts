/** A listed or private table's ready check that runs out: a seat that had not confirmed was stood up, and the page forgets the table; one that had keeps it. */
import { describe, expect, it } from 'vitest';
import { fakeHosted, flush, seatView, tableMsg, welcomeMsg } from './fakes';

async function atReadyCheck(confirmed: boolean) {
  const h = fakeHosted({ welcome: welcomeMsg({ table: 'T1', seat: 2 }) });
  await h.link.connect();
  await flush();
  h.socket().push(tableMsg({ source: 'listed', status: 'readyCheck', you: 2, seats: [seatView(1, 'Sol'), seatView(2, 'Rae')] }));
  h.socket().push({ t: 'readyCheck', start: 'S1', deadlineAt: Date.now() + 30_000, players: [{ seat: 1, name: 'Sol', ready: true }, { seat: 2, name: 'Rae', ready: confirmed }] });
  expect(h.link.table()).not.toBeNull();
  return h;
}

describe('hosted link: a ready check that ran out at a listed table', () => {
  it('a seat that had not confirmed forgets the table, and the notice is kept', async () => {
    const h = await atReadyCheck(false);
    h.socket().push({ t: 'notice', kind: 'readyCheckFailed', text: 'You did not confirm in time: you left the table.' });
    expect(h.link.table()).toBeNull();
    expect(h.storage.session.table).toBeNull();
    expect(h.link.notices().at(-1)?.text).toBe('You did not confirm in time: you left the table.');
  });

  it('a seat that had confirmed keeps the table (the lobby\'s `table` message follows)', async () => {
    const h = await atReadyCheck(true);
    h.socket().push({ t: 'notice', kind: 'readyCheckFailed', text: 'Not every player confirmed in time; the table is open again.' });
    expect(h.link.table()).not.toBeNull();
  });
});
