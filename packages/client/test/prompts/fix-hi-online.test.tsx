/**
 * An automatic answer (auto pay of a cost with one way to pay, auto target of the only opponent) that the server refuses because the game moved on (a
 * 3-4 player game: another player conceded meanwhile) leaves the player a way to go on: the answer is sent again from the newer view, or the prompt's
 * own buttons are shown.
 */
import { act as reactAct, screen } from '@testing-library/react';
import type { Action, GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import type { ActResult } from '../../src/connection/GameConnection';
import { act, find, renderPrompt, scenario } from './harness';

const STALE = { message: 'The game moved on before that action arrived. Look at the board again and choose once more.', rules: [] };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The connection refuses the first action as stale and shows a newer view of the same decision meanwhile; later actions go through. */
function refuseFirst(conn: ReturnType<typeof renderPrompt>['conn'], start: GameState): void {
  const real = conn.act;
  let first = true;
  (conn as { act: (a: Action) => Promise<ActResult> }).act = async (a: Action) => {
    if (!first) return real(a);
    first = false;
    conn.sent.push(a);
    await reactAct(async () => conn.set({ ...start }));
    return { ok: false, error: STALE };
  };
}

describe('an automatic answer refused as stale', () => {
  it('auto pay: the payment is sent again from the newer view, or the prompt shows Auto pay', async () => {
    let s = scenario(['Llanowar Elves', 'Forest'], { p1: { hand: ['Llanowar Elves'], battlefield: ['Forest'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Llanowar Elves', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'payCost', onlyWay: true });
    const start = s;
    // the refusal is in place before the prompt's first effect runs
    const r = renderPrompt({ ...start, pending: null } as GameState);
    refuseFirst(r.conn, start);
    await reactAct(async () => r.conn.set({ ...start }));
    await wait(300);
    await reactAct(async () => r.conn.set({ ...r.conn.state }));
    await wait(300);
    expect(r.conn.sent[0]).toMatchObject({ type: 'answer', answer: { kind: 'payCost', auto: true } });
    const resent = r.conn.sent.length > 1 && r.conn.state.zones.stack.length === 1;
    expect(resent || screen.queryByRole('button', { name: /Auto pay/ }) !== null).toBe(true);
  });

  it('auto target: the opponent is sent again from the newer view, or the prompt offers the opponent', async () => {
    let s = scenario(['Mana Clash', 'Mountain'], { p1: { hand: ['Mana Clash'], battlefield: ['Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mana Clash', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseTargets' });
    const start = s;
    const r = renderPrompt({ ...start, pending: null } as GameState);
    refuseFirst(r.conn, start);
    await reactAct(async () => r.conn.set({ ...start }));
    await wait(300);
    await reactAct(async () => r.conn.set({ ...r.conn.state }));
    await wait(300);
    expect(r.conn.sent[0]).toMatchObject({ type: 'answer', answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } });
    const resent = r.conn.sent.length > 1 && r.conn.state.pending?.kind !== 'chooseTargets';
    expect(resent || screen.queryAllByRole('button').some((b) => /Bob|opponent|p2/i.test(b.textContent ?? ''))).toBe(true);
  });
});
