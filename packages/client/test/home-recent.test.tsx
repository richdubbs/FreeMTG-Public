// Home's Recent area (the last decks played with Play again, the last games with Replay, Continue over a game in progress).
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NavProvider, useNav } from '../src/app/nav';
import type { GameConnection } from '../src/connection/GameConnection';
import type { RecentGame } from '../src/replays/recentGames';
import { HomeRecent, type RecentGamesSource } from '../src/screens/HomeRecent';
import { HomeScreen } from '../src/screens/HomeScreen';
import { noteDecksUsed, recentDecks, resetRecentDecksForTest } from '../src/screens/recentDecks';
import { cssOf } from './css-rules';

const game = (key: string, over: Partial<RecentGame> = {}): RecentGame => ({
  key,
  title: `Game ${key}`,
  result: 'Alice won on turn 7',
  playedAt: '2026-11-12T10:00:00.000Z',
  watchable: true,
  ...over,
});

const source = (games: RecentGame[], watch: RecentGamesSource['watch'] = async () => ({ notice: 'no' })): RecentGamesSource => ({
  load: async () => games,
  watch,
});

function Where() {
  return <output data-testid="where">{useNav().route.screen}</output>;
}

const recent = (src: RecentGamesSource) =>
  render(
    <NavProvider initial={{ screen: 'home' }}>
      <HomeRecent source={src} />
      <Where />
    </NavProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  resetRecentDecksForTest();
});
afterEach(() => {
  localStorage.clear();
  resetRecentDecksForTest();
});

describe('Home', () => {
  it('does not show the Recent area on Home', () => {
    render(
      <NavProvider initial={{ screen: 'home' }}>
        <HomeScreen />
      </NavProvider>,
    );
    expect(screen.queryByRole('heading', { name: 'Recent' })).toBeNull();
  });
});

describe('recent decks', () => {
  it('keeps the newest first, each deck once, and survives a reload', () => {
    noteDecksUsed([{ id: 'a', name: 'Burn' }]);
    noteDecksUsed([{ id: 'b', name: 'Fliers' }, { id: 'b', name: 'Fliers' }]);
    noteDecksUsed([{ id: 'a', name: 'Burn 2' }]);
    expect(recentDecks()).toEqual([{ id: 'a', name: 'Burn 2' }, { id: 'b', name: 'Fliers' }]);
    resetRecentDecksForTest();
    expect(recentDecks().map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('reads a broken stored list as empty', () => {
    localStorage.setItem('openmtg.recentDecks', '{oops');
    expect(recentDecks()).toEqual([]);
  });
});

describe('Home: Recent area', () => {
  it('says so plainly when there are no decks and no games yet', async () => {
    recent(source([]));
    expect(screen.getByText(/No games played yet\. The decks you play with show up here\./)).toBeTruthy();
    expect(await screen.findByText(/No games yet\. Finished games are kept here and on the Replays screen\./)).toBeTruthy();
  });

  it('lists the last three decks, and Play again opens New game', () => {
    noteDecksUsed([1, 2, 3, 4].map((n) => ({ id: `d${n}`, name: `Deck ${n}` })));
    recent(source([]));
    const again = screen.getAllByRole('button', { name: /^Play again with / });
    expect(again.map((b) => b.getAttribute('aria-label'))).toEqual(['Play again with Deck 1', 'Play again with Deck 2', 'Play again with Deck 3']);
    expect(again[0]!.textContent).toBe('Play again');
    fireEvent.click(again[1]!);
    expect(screen.getByTestId('where').textContent).toBe('newGame');
  });

  it('lists the last games with Replay; one this FreeMTG cannot play back says why', async () => {
    recent(source([game('1'), game('2', { result: 'Abandoned on turn 3' }), game('3', { watchable: false })]));
    expect(await screen.findByText('Game 1')).toBeTruthy();
    expect(screen.getByText(/Abandoned on turn 3/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Replay Game 3' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Needs a newer FreeMTG')).toBeTruthy();
    expect(screen.queryByText(/No games yet/)).toBeNull();
  });

  it('Replay opens the replay on the game screen, or shows why it cannot', async () => {
    const watch = vi.fn(async (key: string) => (key === '1' ? { connection: {} as GameConnection } : { notice: 'This replay is no longer in the library.' }));
    recent(source([game('1'), game('2')], watch));
    fireEvent.click(await screen.findByRole('button', { name: 'Replay Game 2' }));
    expect((await screen.findByRole('alert')).textContent).toBe('This replay is no longer in the library.');
    expect(screen.getByTestId('where').textContent).toBe('home');
    fireEvent.click(screen.getByRole('button', { name: 'Replay Game 1' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('game'));
    expect(watch).toHaveBeenCalledWith('1');
  });

  it('All replays opens the Replays screen', async () => {
    recent(source([]));
    await screen.findByText(/No games yet/);
    fireEvent.click(screen.getByRole('button', { name: 'All replays' }));
    expect(screen.getByTestId('where').textContent).toBe('replays');
  });

  it('over a game in progress, Continue returns to it', async () => {
    let nav: ReturnType<typeof useNav> | null = null;
    function Grab() {
      nav = useNav();
      return null;
    }
    render(
      <NavProvider initial={{ screen: 'game', connection: {} as GameConnection }}>
        <Grab />
        <Where />
        <HomeRecent source={source([])} />
      </NavProvider>,
    );
    act(() => nav!.open({ screen: 'home' }));
    const cont = await screen.findByRole('button', { name: 'Continue' });
    expect(screen.getByText('Game in progress')).toBeTruthy();
    expect(screen.queryByText(/No games yet/)).toBeNull();
    fireEvent.click(cont);
    expect(screen.getByTestId('where').textContent).toBe('game');
  });

  it('lays out as two columns that stack on a narrow screen, never wider than the window', () => {
    const css = cssOf('screens/screens.css');
    expect(css).toMatch(/\.home-recent-cols \{[^}]*grid-template-columns: repeat\(auto-fit, minmax\(260px, 1fr\)\)/);
    expect(css).toMatch(/\.home-recent\.hud-panel \{[^}]*width: min\(760px, calc\(100vw - 32px\)\)/);
  });
});
