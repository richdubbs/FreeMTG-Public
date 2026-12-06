/**
 * The note under the prompt while a computer player decides (a game against the computer): after `THINKING_AFTER_MS` with no new view it says which
 * computer is thinking and for how long, so a long think on a big board does not look like a frozen game; after `LONG_THINK_MS` it adds that the game
 * goes on and the rest of the screen still works. The time counts from the last view the screen showed: any change (a pass, an attack) starts it again.
 * Nothing for a person's decision (online or at this screen) or outside a game against the computer.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { GameView, PlayerId } from '@openmtg/engine';
import type { GameConnection } from '../connection/GameConnection';
import { isComputerGame } from '../game/computerPacer';
import { playerName } from './names';

/** How long a computer's decision waits before the note shows (the computer's own pause is at most 1.2 s, at Slow). */
export const THINKING_AFTER_MS = 2000;
/** How long before the note adds that the game has not stopped. */
export const LONG_THINK_MS = 15000;

/** "Computer 2 is thinking… 6 s" as its two parts, and the reassurance after a long think; null before `THINKING_AFTER_MS`. */
export function thinkingText(name: string, ms: number): { line: string; time: string; long: string | null } | null {
  if (ms < THINKING_AFTER_MS) return null;
  const s = Math.floor(ms / 1000);
  const time = s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
  const long = ms >= LONG_THINK_MS ? 'The computer can take a while on a big board. The game has not stopped: the log and the card close-ups still work.' : null;
  return { line: `${name} is thinking…`, time, long };
}

/** Whether `player` is a computer's seat: a game against the computer, and nobody sits at it here. */
export function isComputerSeat(connection: GameConnection, player: PlayerId): boolean {
  return isComputerGame(connection) && !(connection.seated?.() ?? []).includes(player);
}

export function ThinkingNote({ connection, view, player }: { connection: GameConnection; view: GameView; player: PlayerId | null }) {
  // A computer that could not decide says so in the game's status line (game/computer.ts): it is not thinking any more.
  const stuck = useSyncExternalStore(connection.subscribe, () => connection.status?.() ?? null) !== null;
  const computer = player !== null && !stuck && isComputerSeat(connection, player);
  const [since, setSince] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  // Every new view starts the count again; the clock ticks only while a computer decides.
  useEffect(() => {
    const t = Date.now();
    setSince(t);
    setNow(t);
  }, [view, player]);
  useEffect(() => {
    if (!computer) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [computer, view]);
  if (!computer || player === null) return null;
  const text = thinkingText(playerName(view, player), now - since);
  if (!text) return null;
  return (
    <div className="prompt-thinking" role="status" aria-label="Computer thinking">
      <p className="prompt-thinking-line">
        <span className="prompt-thinking-dots" aria-hidden="true" />
        {text.line} <span className="prompt-thinking-time">{text.time}</span>
      </p>
      {text.long && <p className="prompt-thinking-long">{text.long}</p>}
    </div>
  );
}
