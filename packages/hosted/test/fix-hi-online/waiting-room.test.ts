/**
 * The waiting room of a table that has not started: a seat stood up by a ready check that ran out is told it left the table; `leave` during a quick
 * match's ready check takes the player out of the match (the game starts without them, or not at all).
 */
import { describe, expect, it } from 'vitest';
import { createTable, TEST_DECK } from '../m13-6/harness';
import { confirm, enqueue, makeMatchRig } from '../m13-9-wiring/rig';

describe('a listed table\'s ready check runs out', () => {
  it('the seat that did not confirm is told it left the table; the one that confirmed that the table is open again', async () => {
    const r = await makeMatchRig();
    const sol = await r.player('Sol');
    const rae = await r.player('Rae');
    const { table } = await createTable(sol, { format: 'casual' });
    expect(await rae.cmd({ t: 'join', table, deck: TEST_DECK })).toMatchObject({ ok: true });
    await confirm(sol);
    for (let i = 0; i < 40; i++) await r.step(1_000);
    expect(r.gateway.tables.seatOf(rae.session)).toBeNull();
    const raeNotice = rae.of('notice').filter((n) => n.kind === 'readyCheckFailed');
    expect(raeNotice.map((n) => n.text)).toEqual(['You did not confirm in time: you left the table.']);
    expect(sol.of('notice').filter((n) => n.kind === 'readyCheckFailed').map((n) => n.text)).toEqual(['Not every player confirmed in time; the table is open again.']);
    expect(sol.last('table')!.table.status).toBe('lobby');
  });
});

describe('leave during a quick match\'s ready check', () => {
  for (const confirmedFirst of [true, false]) {
    it(`takes the player out of the match (${confirmedFirst ? 'after' : 'before'} confirming): no game starts with them`, async () => {
      const r = await makeMatchRig();
      const cal = await r.player('Cal');
      const dee = await r.player('Dee');
      await enqueue(cal);
      await enqueue(dee);
      if (confirmedFirst) await confirm(cal);
      else await cal.client.until(() => cal.last('readyCheck') !== undefined);
      expect(await cal.cmd({ t: 'leave' })).toMatchObject({ ok: true });
      expect(r.service.busy(cal.session)).toBe(false);
      await dee.cmd({ t: 'ready', start: dee.last('readyCheck')!.start });
      for (let i = 0; i < 3; i++) await r.step(1_000);
      expect(cal.of('start')).toHaveLength(0);
      expect(dee.of('start')).toHaveLength(0);
      expect(r.matchRuntime.starts).toHaveLength(0);
    });
  }

  it('also for a player whose last game is over (its seat at that table is kept for the game chat)', async () => {
    const r = await makeMatchRig();
    const cal = await r.player('Cal');
    const dee = await r.player('Dee');
    const { table } = await createTable(cal, { format: 'casual' });
    expect(await dee.cmd({ t: 'join', table, deck: TEST_DECK })).toMatchObject({ ok: true });
    await confirm(cal);
    await confirm(dee);
    await cal.client.until(() => cal.last('table')!.table.status === 'playing');
    r.gateway.events.ended!({ game: table, end: { kind: 'win' } as never, record: null, status: 'finished', units: 1 });
    expect(r.gateway.tables.seatOf(cal.session)).not.toBeNull();
    const before = r.matchRuntime.starts.length;
    expect(await enqueue(cal)).toMatchObject({ ok: true });
    expect(await enqueue(dee)).toMatchObject({ ok: true });
    await cal.client.until(() => cal.of('readyCheck').some((m) => m.start !== cal.of('readyCheck')[0]!.start));
    expect(await cal.cmd({ t: 'leave' })).toMatchObject({ ok: true });
    expect(r.service.busy(cal.session)).toBe(false);
    await dee.cmd({ t: 'ready', start: dee.last('readyCheck')!.start });
    for (let i = 0; i < 3; i++) await r.step(1_000);
    expect(r.matchRuntime.starts.length).toBe(before);
  });
});
