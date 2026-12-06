/**
 * A draw by loop (CR 733.4): the client side.
 *  - The priority prompt shows "Propose a draw by loop" while something is on the stack, and not after this player proposed one this turn; it sends
 *    `proposeDraw`.
 *  - The `drawOffer` decision: the other player sees who proposed it; "Accept the draw" ends the game in a draw, "Decline" gives the proposer priority again.
 */
import { screen } from '@testing-library/react';
import { legalActions, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { act, answer, click, find, renderPrompt, scenario } from './harness';

/** Alice casts Lightning Bolt at Bob and holds priority (full control, the scenario default). */
function bolted(): GameState {
  let s = scenario(['Lightning Bolt', 'Mountain'], { p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.object === find(s, 'Lightning Bolt', 'hand', 'p1'))!.action);
  for (let i = 0; i < 10 && s.pending !== null && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(s.pending.prompt);
  }
  expect(s.zones.stack).toHaveLength(1);
  return s;
}

describe('a draw by loop from the priority prompt (CR 733.4)', () => {
  it('no button while the stack is empty', () => {
    renderPrompt(scenario(['Mountain'], { p1: { battlefield: ['Mountain'] } }));
    expect(screen.getByRole('button', { name: 'Pass priority' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Propose a draw by loop' })).toBeNull();
  });

  it('with a spell on the stack: the button sends proposeDraw; Bob accepts and the game is a draw', async () => {
    const { conn } = renderPrompt(bolted());
    await click('Propose a draw by loop');
    expect(conn.sent.at(-1)).toEqual({ type: 'proposeDraw', player: 'p1' });
    expect(conn.state.pending).toMatchObject({ kind: 'drawOffer', player: 'p2', proposer: 'p1' });
    expect(screen.getByText('Alice proposes a draw')).toBeTruthy();
    await click('Accept the draw');
    expect(conn.lastAnswer()).toEqual({ kind: 'drawOffer', accept: true });
    expect(conn.errors).toEqual([]);
    expect(conn.state.result).toMatchObject({ winner: null });
  });

  it('Bob declines: Alice has priority again and the button is gone for the rest of the turn', async () => {
    const { conn } = renderPrompt(bolted());
    await click('Propose a draw by loop');
    await click('Decline');
    expect(conn.lastAnswer()).toEqual({ kind: 'drawOffer', accept: false });
    expect(conn.state.result).toBeNull();
    expect(conn.state.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(screen.queryByRole('button', { name: 'Propose a draw by loop' })).toBeNull();
  });
});
