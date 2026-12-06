/**
 * The newest replays for Home's Recent area (screens/HomeRecent.tsx, which loads this module only when Home opens, so Home's own code carries no replay
 * code), and watching one from there as the Replays screen does.
 */
import type { GameConnection } from '../connection/GameConnection';
import { pageReplays } from './env';
import { resultText } from './file';
import { replayStatus } from './library';
import { openReplay } from './openReplay';

export interface RecentGame {
  key: string;
  title: string;
  /** "Alice won on turn 14", "Abandoned on turn 6". */
  result: string;
  /** ISO time the game was played. */
  playedAt: string;
  /** False when this FreeMTG cannot play it back (it needs a newer one). */
  watchable: boolean;
}

/** The newest `n` replays of this browser's library. */
export async function loadRecentGames(n = 3): Promise<RecentGame[]> {
  const env = pageReplays();
  const list = await env.library.list();
  return list.slice(0, n).map((e) => ({
    key: e.key,
    title: e.summary.title || 'Untitled replay',
    result: resultText(e.summary.game),
    playedAt: e.summary.createdAt,
    watchable: replayStatus(e.summary, env.build) !== 'needsNewer',
  }));
}

/** Open a replay to watch: its connection, or a plain notice why it cannot be watched. */
export async function watchRecentGame(key: string): Promise<{ connection: GameConnection } | { notice: string }> {
  const read = await pageReplays().library.read(key);
  if (!read.ok) return { notice: `This replay cannot be watched: ${read.error.message}` };
  const opened = await openReplay(read.value);
  return opened.connection ? { connection: opened.connection } : { notice: opened.notice };
}
