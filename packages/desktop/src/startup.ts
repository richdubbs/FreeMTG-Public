/**
 * What the desktop app's start (main.ts) decides without Electron: the window's web preferences, whether the card index needs the first-start
 * download (or a rebuild), and the message when that download fails. No Electron import here, so the tests check it directly.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The app window's web preferences. Spell check is off: with it on, Chromium fetches its dictionaries from Google's servers at every start, and the
 * app reaches only the hosts it is made for (Scryfall, GitHub releases, the hosted server when set).
 */
export const WEB_PREFERENCES = { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } as const;

/**
 * Whether the card index in `cacheDir` is complete: both index files and a bulk-meta.json with the index stats, which the card download writes
 * only once the index is built. The server's card store needs both files; a start that finds the index incomplete runs the card refresh, which
 * rebuilds the index from the downloaded file when it is there (no network) and downloads it otherwise.
 */
export function cardIndexComplete(cacheDir: string): boolean {
  if (!cardIndexFilesPresent(cacheDir)) return false;
  try {
    const meta = JSON.parse(readFileSync(path.join(cacheDir, 'bulk-meta.json'), 'utf8')) as { index?: unknown };
    return typeof meta === 'object' && meta !== null && meta.index !== undefined && meta.index !== null;
  } catch {
    return false;
  }
}

/**
 * Whether both index files are in `cacheDir`: a card refresh that fails (no network) while they are there leaves the last complete index in place
 * (each file is replaced whole), so FreeMTG starts with it.
 */
export function cardIndexFilesPresent(cacheDir: string): boolean {
  return existsSync(path.join(cacheDir, 'cards.jsonl')) && existsSync(path.join(cacheDir, 'tokens.jsonl'));
}

/** A start failure whose message is already written for the player (what happened and what to do): shown as it is. */
export class StartProblem extends Error {}

/** The error shown when the first start cannot get the card data: what to do, then the cause. */
export function cardDownloadFailure(e: unknown): Error {
  const cause = e instanceof Error ? e.message : String(e);
  return new StartProblem(
    'FreeMTG could not download the card data from Scryfall. The first start needs an internet connection to download it: ' +
      `check the connection and start FreeMTG again.\n\n(${cause})`,
  );
}

/** The text of the "FreeMTG could not start" box: a StartProblem as it is; anything else gets what to do first, then the cause. */
export function startFailureText(e: unknown): string {
  if (e instanceof StartProblem) return e.message;
  const cause = e instanceof Error ? e.message : String(e);
  return (
    'Something went wrong while FreeMTG was starting. Start FreeMTG again. If this keeps happening, restart the computer and then start FreeMTG.' +
    `\n\n(${cause})`
  );
}

/**
 * The small line under the waiting screen's message for a line of the card download's log, in the player's words; null keeps the line shown. Lines
 * meant for whoever maintains the card lists (warnings with commands to run) and web addresses never reach the screen.
 */
export function waitingLine(line: string): string | null {
  if (/^Asking Scryfall/.test(line)) return 'Asking Scryfall for the latest cards...';
  if (/^Downloading /.test(line)) {
    const size = /\(([\d.]+) MiB\)/.exec(line);
    return size ? `Downloading the cards (${size[1]} MB)...` : 'Downloading the cards...';
  }
  if (/^Building the local card index/.test(line)) return 'Getting the cards ready...';
  if (/rate limit/i.test(line)) return 'Scryfall is busy: waiting a moment, then trying again...';
  return null;
}

/**
 * Copies user data (Scryfall card cache, decks, replays, settings) from the legacy OpenMTG profile folder to the FreeMTG profile folder on the first
 * launch after renaming the app.
 */
export function migrateLegacyUserData(userDataDir: string): void {
  const legacyDir = path.join(path.dirname(userDataDir), 'OpenMTG');
  const marker = path.join(userDataDir, '.migrated-from-openmtg');
  if (legacyDir === userDataDir || !existsSync(legacyDir) || existsSync(marker)) return;
  try {
    mkdirSync(userDataDir, { recursive: true });
    for (const sub of ['data', 'Local Storage', 'IndexedDB']) {
      const src = path.join(legacyDir, sub);
      const dest = path.join(userDataDir, sub);
      if (!existsSync(src) || existsSync(dest)) continue;
      try {
        cpSync(src, dest, { recursive: true, force: false, errorOnExist: false });
      } catch {
        // Skip locked or unreadable entries and continue migrating remaining data.
      }
    }
    writeFileSync(marker, '1\n');
  } catch {
    // Migration failure never blocks startup.
  }
}
