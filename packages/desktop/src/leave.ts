/**
 * Closing the window during a game. The game screen cancels `beforeunload` while a game is in progress (so a browser asks "Leave site?"); Electron shows
 * no question for that and silently keeps the window open unless the main process handles `will-prevent-unload`. This asks the player instead: Leave
 * closes the window (the game is kept as a replay, as when leaving from the game), Stay keeps it open.
 */
import type { MessageBoxSyncOptions } from 'electron';

export const LEAVE_BUTTON = 0;

export const LEAVE_QUESTION: MessageBoxSyncOptions = {
  type: 'question',
  buttons: ['Leave the game', 'Stay'],
  defaultId: LEAVE_BUTTON,
  cancelId: 1,
  noLink: true,
  title: 'FreeMTG',
  message: 'Leave this game?',
  detail: 'The game ends here and cannot be continued. A local game that has started is kept as a replay on the Replays screen.',
};

/** The `will-prevent-unload` handler: `ask` shows the question and returns the chosen button; Leave lets the page unload. */
export function confirmLeave(event: { preventDefault(): void }, ask: (options: MessageBoxSyncOptions) => number): boolean {
  const leave = ask(LEAVE_QUESTION) === LEAVE_BUTTON;
  if (leave) event.preventDefault();
  return leave;
}
