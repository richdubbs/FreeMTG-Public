// @vitest-environment jsdom
/**
 * The read-only notices above the prompt in a replay: a random result (CR 705, 706) stays named above the prompt for the rest of its turn, as in the game,
 * read from the perspective's own view (a redacted line arrives in its public form, CR 400.2). A delayed ability waiting for an event (CR 603.7) and what
 * waits for the seat's next spell (CR 601.2f) are named as in the game. The notices with buttons that play a card stay out.
 */
import { act as reactAct, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { compileCard, type GameConfig } from '@openmtg/engine';
import { createReplayConnection, type ReplayConnection } from '../../../src/connection/ReplayConnection';
import { FIXTURE_DEFS, renderGameApp } from '../../game-fixtures';
import { playedGame, replayFileOf, TEST_BUILD, type PlayedGame } from '../../connection/replay-files';

afterEach(cleanup);

const DICE = compileCard({ name: 'Test Dicer', layout: 'normal', mana_cost: '{R}', type_line: 'Creature — Goblin', power: '1', toughness: '1', oracle_text: 'When Test Dicer enters, roll a d20.' });
const DEFS = [...FIXTURE_DEFS, DICE];
const fill = (n: number, id: string) => Array.from({ length: n }, () => id);

function diceGame(): PlayedGame {
  const id = (name: string) => DEFS.find((d) => d.name === name)!.id;
  const config: GameConfig = {
    seed: 'rpl-notices',
    players: [
      { id: 'p1', name: 'Alice', deck: [...fill(16, id('Mountain')), ...fill(24, id('Test Dicer'))] },
      { id: 'p2', name: 'Bob', deck: [...fill(17, id('Forest')), ...fill(23, id('Test Bear'))] },
    ],
    defs: DEFS,
    options: { startingLife: 8, skipMulligans: true, startingPlayer: 'p1' },
  };
  return playedGame(config, 'rpl-notices', 300);
}

const ECHO = compileCard({ name: 'Test Echo', layout: 'normal', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.' });
const DISCOUNT = compileCard({ name: 'Test Discount', layout: 'normal', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'The next instant or sorcery spell you cast this turn costs {1} less to cast. Draw a card.' });

function waitingGame(): PlayedGame {
  const defs = [...FIXTURE_DEFS, ECHO, DISCOUNT];
  const id = (name: string) => defs.find((d) => d.name === name)!.id;
  const config: GameConfig = {
    seed: 'rpl-notices-2',
    players: [
      { id: 'p1', name: 'Alice', deck: [...fill(16, id('Mountain')), ...fill(8, id('Test Echo')), ...fill(8, id('Test Discount')), ...fill(8, id('Test Shock'))] },
      { id: 'p2', name: 'Bob', deck: [...fill(17, id('Forest')), ...fill(23, id('Test Bear'))] },
    ],
    defs,
    options: { startingLife: 8, skipMulligans: true, startingPlayer: 'p1' },
  };
  return playedGame(config, 'p', 400);
}

const opened: ReplayConnection[] = [];
afterEach(() => {
  for (const c of opened.splice(0)) c.controller.dispose();
});

describe('replay notices', { timeout: 300_000 }, () => {
  it('names this turn\'s random results above the prompt, as the game does', async () => {
    const g = diceGame();
    const conn = createReplayConnection(replayFileOf(g), { engineBuild: TEST_BUILD });
    opened.push(conn);
    await reactAct(() => conn.controller.ready());
    render(renderGameApp(conn));
    const c = conn.controller;
    let seen: string | null = null;
    for (let i = 0; i < 300 && c.state().position < c.state().last && seen === null; i++) {
      await reactAct(() => void c.step(1));
      const v = conn.view();
      const roll = v.log.find((e) => e.turn === v.turn.number && / rolls a d20: \d+\./.test(e.text));
      if (roll) seen = roll.text;
    }
    expect(seen, 'the game has a die roll').not.toBeNull();
    const notice = screen.getByRole('status', { name: 'Random results this turn' });
    expect(notice.textContent).toContain(seen!);
    // One more step in the same turn keeps it there (the caption names only the change just shown).
    const turn = conn.view().turn.number;
    await reactAct(() => void c.step(1));
    if (conn.view().turn.number === turn) expect(screen.getByRole('status', { name: 'Random results this turn' }).textContent).toContain(seen!);
    // Nothing that plays a card from a replay.
    expect(screen.queryByRole('button', { name: /^Play |^Cast / })).toBeNull();
  });

  it('names a delayed ability waiting for an event and what waits for the seat\'s next spell, as the game does', async () => {
    const conn = createReplayConnection(replayFileOf(waitingGame()), { engineBuild: TEST_BUILD });
    opened.push(conn);
    await reactAct(() => conn.controller.ready());
    render(renderGameApp(conn));
    const c = conn.controller;
    let delayed = false;
    let next = false;
    for (let i = 0; i < 400 && c.state().position < c.state().last && !(delayed && next); i++) {
      await reactAct(() => void c.step(1));
      const v = conn.view();
      if (!delayed && (v.delayedTriggers ?? []).length > 0) {
        delayed = true;
        expect(screen.getByRole('status', { name: 'Delayed abilities waiting for an event' }).textContent).toMatch(/Test Echo/);
      }
      if (!next && v.viewer !== null && (v.turn.nextSpell ?? []).some((r) => r.player === v.viewer)) {
        next = true;
        expect(screen.getByRole('status', { name: 'Your next spell this turn' }).textContent).toMatch(/costs \{1\} less to cast/);
      }
    }
    expect(delayed, 'the game has a delayed ability').toBe(true);
    expect(next, 'the game has a next-spell discount').toBe(true);
  });
});
