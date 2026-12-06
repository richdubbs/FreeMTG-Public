/**
 * Watching a replay: the timeline's turn colours are named on screen (a key in the rail, not hover text), "Go to turn" jumps straight to a turn by
 * number and says whose turn it is, and the stop lights of the watched player are shown as they were, not offered as something to click.
 */
import { act as reactAct, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createReplayConnection, type ReplayConnection } from '../../../src/connection/ReplayConnection';
import { readOnlyPrompt } from '../../../src/replays/viewer/ReplayPrompt';
import { hotSeatConfig, renderGameApp } from '../../game-fixtures';
import { playedGame, replayFileOf, TEST_BUILD, type PlayedGame } from '../../connection/replay-files';

let game: PlayedGame | null = null;
function aGame(): PlayedGame {
  game ??= playedGame({ ...hotSeatConfig('rpl-timeline-key', 8), options: { startingLife: 8, skipMulligans: true, startingPlayer: 'p1' } }, 'rpl-timeline-key', 400);
  return game;
}

const opened: ReplayConnection[] = [];
afterEach(() => {
  cleanup();
  for (const c of opened.splice(0)) c.controller.dispose();
});

async function open(): Promise<ReplayConnection> {
  const conn = createReplayConnection(replayFileOf(aGame(), { agreed: ['p1'] }), { engineBuild: TEST_BUILD });
  opened.push(conn);
  await reactAct(() => conn.controller.ready());
  return conn;
}

const rail = () => screen.getByRole('region', { name: 'Prompt' });

describe('reading a replay timeline', { timeout: 300_000 }, () => {
  it("names every turn colour of the timeline on screen; the dots' legend sits under the timeline", async () => {
    const conn = await open();
    render(renderGameApp(conn));
    const key = within(rail()).getByLabelText('Timeline key');
    const text = key.textContent ?? '';
    for (const p of conn.controller.state().players) expect(text).toContain(`${p.name}'s turn`);
    // The dots are named once, in the legend under the timeline, not again in this key.
    expect(text).not.toContain('Spell cast');
    expect(document.querySelector('.replay-legend')?.textContent ?? '').toMatch(/Spell cast|Combat damage|Life change/);
    // Each key swatch uses the same seat colour hook as the timeline's turn lines.
    expect(key.querySelectorAll('.replay-key-line[data-seat]').length).toBe(conn.controller.state().players.length);
  });

  it('"Go to turn" lists each turn with whose it is and shows the start of the turn picked', async () => {
    const conn = await open();
    render(renderGameApp(conn));
    const c = conn.controller;
    await reactAct(() => void c.seek(c.state().last));
    const select = within(rail()).getByLabelText('Go to turn') as HTMLSelectElement;
    const names = new Map(c.state().players.map((p) => [p.id, p.name]));
    const t3 = c.state().ticks.find((t) => t.turn === 3)!;
    expect(t3).toBeTruthy();
    expect([...select.options].map((o) => o.textContent)).toContain(`Turn 3 · ${names.get(t3.player)}`);
    await reactAct(() => void fireEvent.change(select, { target: { value: '3' } }));
    expect(conn.view().turn.number).toBe(3);
    expect(c.state().position).toBe(t3.position);
    expect(select.value).toBe('3');
  });

  it("shows the watched player's stop lights as they were, not as buttons to click", async () => {
    const conn = await open();
    render(renderGameApp(conn));
    await reactAct(() => void conn.controller.seekTurn(2));
    const toggles = [...document.querySelectorAll<HTMLButtonElement>('.stop-toggle')];
    expect(toggles.length).toBeGreaterThan(0);
    expect(toggles.every((b) => b.disabled)).toBe(true);
    expect((document.querySelector('.full-control input') as HTMLInputElement | null)?.disabled ?? true).toBe(true);
  });

  it('the read-only prompt names the deciding player once ("Alice: Precombat main phase", never "Alice: Alice: ...")', async () => {
    const conn = await open();
    const c = conn.controller;
    let named = 0;
    for (let i = 0; i < 60 && c.step(1); i++) {
      const v = conn.view();
      const text = readOnlyPrompt(v);
      if (!v.pending || text === null || text.startsWith('Waiting for')) continue;
      const name = v.players.find((p) => p.id === v.pending!.player)!.name;
      expect(text.startsWith(`${name}: ${name}:`)).toBe(false);
      if (v.pending.prompt.startsWith(`${name}:`)) named++;
    }
    // The game has decisions whose engine text already starts with the name: those are the ones that read twice before.
    expect(named).toBeGreaterThan(0);
  });
});
