/**
 * Home's Recent area: the last three decks games were started with (Play again opens New game with that deck) and the last three games (Replay watches
 * one; over a game in progress, Continue returns to it). Each list says so plainly when it is empty. The games come from the replay library, loaded
 * only when Home opens (replays/recentGames.ts), so Home's own code carries no replay code.
 */
import { useEffect, useState } from 'react';
import { useNav } from '../app/nav';
import type { GameConnection } from '../connection/GameConnection';
import type { RecentGame } from '../replays/recentGames';
import { useRecentDecks } from './recentDecks';

export interface RecentGamesSource {
  load(): Promise<RecentGame[]>;
  watch(key: string): Promise<{ connection: GameConnection } | { notice: string }>;
}

const pageSource: RecentGamesSource = {
  load: () => import('../replays/recentGames').then((m) => m.loadRecentGames(3)),
  watch: (key) => import('../replays/recentGames').then((m) => m.watchRecentGame(key)),
};

/** "12 Nov", or the time for a game today. */
function whenText(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (d.toDateString() === now.toDateString()) return `today ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function HomeRecent({ source = pageSource }: { source?: RecentGamesSource }) {
  const nav = useNav();
  const decks = useRecentDecks().slice(0, 3);
  const [games, setGames] = useState<RecentGame[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    source.load().then(
      (g) => live && setGames(g),
      (e: unknown) => {
        console.error('[Home] recent games', e);
        if (live) setGames([]);
      },
    );
    return () => {
      live = false;
    };
  }, [source]);
  const now = new Date();

  const replay = async (g: RecentGame) => {
    setNotice(null);
    try {
      const r = await source.watch(g.key);
      if ('connection' in r) nav.go({ screen: 'game', connection: r.connection });
      else setNotice(r.notice);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section className="hud-panel home-recent" aria-labelledby="home-recent-title">
      <h2 id="home-recent-title">Recent</h2>
      <div className="home-recent-cols">
        <div className="home-recent-col">
          <h3>Decks you played</h3>
          {decks.length === 0 ? (
            <p className="home-recent-empty">No games played yet. The decks you play with show up here.</p>
          ) : (
            <ul>
              {decks.map((d) => (
                <li key={d.id}>
                  <span className="home-recent-name">{d.name}</span>
                  <button type="button" onClick={() => nav.go({ screen: 'newGame', deckId: d.id })} aria-label={`Play again with ${d.name}`}>
                    Play again
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="home-recent-col">
          <h3>Your games</h3>
          <ul>
            {nav.inGame && (
              <li>
                <span className="home-recent-name">
                  Game in progress
                  <small>still going</small>
                </span>
                <button type="button" className="button-primary" onClick={nav.toGame}>
                  Continue
                </button>
              </li>
            )}
            {(games ?? []).map((g) => (
              <li key={g.key}>
                <span className="home-recent-name">
                  {g.title}
                  <small>
                    {g.result}
                    {whenText(g.playedAt, now) && ` · ${whenText(g.playedAt, now)}`}
                  </small>
                </span>
                <button type="button" onClick={() => void replay(g)} disabled={!g.watchable} aria-label={`Replay ${g.title}`}>
                  Replay
                </button>
                {!g.watchable && <small className="home-recent-why">Needs a newer FreeMTG</small>}
              </li>
            ))}
          </ul>
          {games === null && !nav.inGame && <p className="home-recent-empty">Loading…</p>}
          {games !== null && games.length === 0 && !nav.inGame && (
            <p className="home-recent-empty">No games yet. Finished games are kept here and on the Replays screen.</p>
          )}
          {notice && (
            <p className="home-recent-notice" role="alert">
              {notice}
            </p>
          )}
          <button type="button" className="home-recent-all" onClick={() => nav.go({ screen: 'replays' })}>
            All replays
          </button>
        </div>
      </div>
    </section>
  );
}
