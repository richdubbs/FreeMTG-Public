/**
 * The game screen's pace for games against the computer, kept apart from game/computer.ts so the game screen can attach its pace
 * without loading the AI (packages/ai) for online games and replays. A game against the computer (`ComputerGame` in game/computer.ts, or a game in the
 * game worker, connection/WorkerConnection.ts) registers here under its connection; the game screen attaches its pace by that connection, sealed or not.
 */
import type { GameConnection } from '../connection/GameConnection';
import type { ComputerPacer, ComputerSpeed, PacedComputers } from '@openmtg/play/computerPacer';
import { sealConnection } from './sealed';

// What the computer needs of the screen's pace, and a game that waits for it (types only; @openmtg/play).
export type { ComputerPacer, PacedComputers } from '@openmtg/play/computerPacer';

/** Each game against the computer by itself and by its sealed form (game/sealed.ts), for `attachComputerPacer`. Never handed out. */
const games = new WeakMap<object, PacedComputers>();

/** Register a game against the computer under its connection and the connection's sealed form, for `attachComputerPacer`. */
export function registerComputerPacing(connection: GameConnection, game: PacedComputers): void {
  games.set(connection, game);
  games.set(sealConnection(connection), game);
}

/**
 * The game screen tells a game against the computer (by its connection, sealed or not) about its pace, so the computers act only once the board
 * has shown every change. Returns the function that detaches it; a connection that is not such a game is left alone.
 */
export function attachComputerPacer(connection: object, pacer: ComputerPacer): () => void {
  return games.get(connection)?.attachPacer(pacer) ?? (() => {});
}

/**
 * The Animation speed setting (Settings) as it is now: a game against the computer (by its connection, sealed or not) paces its computers by it from
 * their next action on, so a change made during the game applies at once. A connection that is not such a game is left alone.
 */
export function setComputerSpeed(connection: object, speed: ComputerSpeed): void {
  games.get(connection)?.setSpeed?.(speed);
}

/** Whether a connection (sealed or not) is a game against the computer: every seat nobody sits at (`GameConnection.seated`) is then a computer's. */
export function isComputerGame(connection: object): boolean {
  return games.has(connection);
}

/** The game screen's paced connection over a game against the computer counts as that game for `isComputerGame` (the prompt reads the paced one). */
export function shareComputerGame(source: object, paced: object): void {
  const game = games.get(source);
  if (game) games.set(paced, game);
}
