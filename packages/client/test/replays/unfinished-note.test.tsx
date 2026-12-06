// A game left by a reload or a closed page cannot be continued: the start-up sweep keeps it as an abandoned replay and Home says so, with the way to it.
import { checkpointAfter, GameSession } from '@openmtg/engine';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NavProvider, useNav } from '../../src/app/nav';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { actionOp, headOp, RECORD_VERSION, type InProgressHead } from '../../src/replays/inProgress';
import { sweepOnStart } from '../../src/replays/record';
import { recordedGameInfo } from '../../src/replays/recorder';
import { dismissUnfinished, noteUnfinished } from '../../src/replays/unfinishedNotice';
import { UnfinishedGamesNote } from '../../src/screens/HomeScreen';
import { duel, playUntil, testClock, testEnv } from './helpers';

afterEach(() => act(() => dismissUnfinished()));

function Screen() {
  const nav = useNav();
  return (
    <>
      <span data-testid="screen">{nav.route.screen}</span>
      <UnfinishedGamesNote />
    </>
  );
}

describe('Home: the games a reload or a closed page left unfinished', () => {
  it('the start-up sweep names the game it kept as an abandoned replay', async () => {
    const clock = testClock();
    const env = testEnv({ now: clock.now });
    const conn = new LocalConnection(duel('unfinished-note'));
    await playUntil(conn, () => conn.session.actions.length >= 8);
    const startMs = clock.now() - 3_600_000;
    const info = recordedGameInfo(conn, 'casual', 'r-unfinished-note', startMs, env);
    const head: InProgressHead = { ...info, key: info.id, type: 'head', version: RECORD_VERSION, startMs, agreed: [] };
    const s = new GameSession(conn.session.config);
    const ops = [headOp(head)];
    conn.session.actions.forEach((a, i) => {
      const before = s.state;
      s.apply(a);
      ops.push(actionOp(head.id, i, a, (i + 1) * 1000, checkpointAfter(i, before.turn.number, s.state, false)));
    });
    await env.db.write(ops);

    render(
      <NavProvider>
        <Screen />
      </NavProvider>,
    );
    expect(screen.queryByRole('status', { name: 'Unfinished game' })).toBeNull();
    await act(() => sweepOnStart(env));
    const title = (await env.library.entry(head.id))!.summary.title;
    expect(title).toBeTruthy();
    const note = screen.getByRole('status', { name: 'Unfinished game' });
    expect(note.textContent).toContain(`Your game “${title}” was closed before it ended`);
    expect(note.textContent).toContain('A game cannot be continued after that.');
    expect(note.textContent).toContain('kept as a replay on the Replays screen');
  });

  it('Open Replays goes to the replays and OK puts the note away; several games are counted', () => {
    render(
      <NavProvider>
        <Screen />
      </NavProvider>,
    );
    act(() => noteUnfinished(['Alice vs Computer, Casual', 'Alice vs Bob, Standard']));
    expect(screen.getByRole('status').textContent).toContain('2 games (“Alice vs Computer, Casual”, “Alice vs Bob, Standard”) were closed before they ended');
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('status')).toBeNull();
    act(() => noteUnfinished(['Alice vs Computer, Casual']));
    fireEvent.click(screen.getByRole('button', { name: 'Open Replays' }));
    expect(screen.getByTestId('screen').textContent).toBe('replays');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
