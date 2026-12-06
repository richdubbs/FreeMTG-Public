/**
 * The app's one port. The page's decks, pictures, replays (IndexedDB), settings and profiles (localStorage) are kept per origin, the port included:
 * a page served from any other port opens with an empty library and, at its first start, writes empty settings over the ones carried from the
 * server. So the server starts on this port or not at all; a busy port is a message for the player, never another port.
 */
import { StartProblem } from './startup';

export const APP_PORT = 47600;

/** What the player is told when the port is taken. */
export function portInUseMessage(port: number = APP_PORT): string {
  return (
    `Another program is already using port ${port}, which FreeMTG needs. It may be another copy of FreeMTG or the old OpenMTG. ` +
    'Close that program and start FreeMTG again. If you cannot find it, restart the computer. ' +
    'FreeMTG always uses this port, because your decks and settings are kept with it.'
  );
}

/** Starts the server on APP_PORT; a port in use rejects with portInUseMessage, anything else as it was. */
export async function startOnAppPort<T>(start: (port: number) => Promise<T>): Promise<T> {
  try {
    return await start(APP_PORT);
  } catch (e) {
    if ((e as NodeJS.ErrnoException | null)?.code === 'EADDRINUSE') throw new StartProblem(portInUseMessage());
    throw e;
  }
}
