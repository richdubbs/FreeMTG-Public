/** The desktop app's start: the window reaches no outside host by itself, a half-written card index is rebuilt, a failed first download says what to do. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cardDownloadFailure, cardIndexComplete, cardIndexFilesPresent, migrateLegacyUserData, startFailureText, StartProblem, waitingLine, WEB_PREFERENCES } from '../src/startup';
import { portInUseMessage } from '../src/port';

const dirWith = (files: Record<string, string>) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'openmtg-startup-'));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text);
  return dir;
};

describe('desktop start', () => {
  it('turns spell check off, so the window does not fetch dictionaries from Google at every start', () => {
    expect(WEB_PREFERENCES.spellcheck).toBe(false);
    expect(WEB_PREFERENCES).toMatchObject({ contextIsolation: true, nodeIntegration: false, sandbox: true });
  });

  it('takes the card index as complete only with both index files and the index stats in bulk-meta.json', () => {
    const meta = JSON.stringify({ downloaded_at: new Date().toISOString(), index: { schema: 3, cards: 1 } });
    const metaWithoutIndex = JSON.stringify({ downloaded_at: new Date().toISOString() });
    expect(cardIndexComplete(dirWith({ 'cards.jsonl': '{}\n', 'tokens.jsonl': '{}\n', 'bulk-meta.json': meta }))).toBe(true);
    // cut off after cards.jsonl: the server's card store would have no cards
    expect(cardIndexComplete(dirWith({ 'cards.jsonl': '{}\n', 'bulk-meta.json': metaWithoutIndex }))).toBe(false);
    expect(cardIndexComplete(dirWith({ 'cards.jsonl': '{}\n', 'bulk-meta.json': meta }))).toBe(false);
    expect(cardIndexComplete(dirWith({ 'cards.jsonl': '{}\n', 'tokens.jsonl': '{}\n', 'bulk-meta.json': metaWithoutIndex }))).toBe(false);
    expect(cardIndexComplete(dirWith({ 'cards.jsonl': '{}\n', 'tokens.jsonl': '{}\n' }))).toBe(false);
    expect(cardIndexComplete(dirWith({}))).toBe(false);
  });

  it('keeps a start with both index files going when the refresh fails (the last complete index is still there)', () => {
    const metaWithoutIndex = JSON.stringify({ downloaded_at: '2026-01-01T00:00:00Z' });
    const dir = dirWith({ 'cards.jsonl': '{}\n', 'tokens.jsonl': '{}\n', 'bulk-meta.json': metaWithoutIndex });
    expect(cardIndexComplete(dir)).toBe(false); // the refresh runs
    expect(cardIndexFilesPresent(dir)).toBe(true); // and its failure does not stop the start
    expect(cardIndexFilesPresent(dirWith({ 'cards.jsonl': '{}\n' }))).toBe(false);
  });

  it('says the first start needs the internet when the card download fails', () => {
    const e = cardDownloadFailure(new TypeError('fetch failed'));
    expect(e.message).toMatch(/internet connection/);
    expect(e.message).toMatch(/start FreeMTG again/);
    expect(e.message).toMatch(/fetch failed/);
  });

  it('shows a player message as it is in the "could not start" box, and puts what to do before any other failure', () => {
    expect(startFailureText(cardDownloadFailure(new TypeError('fetch failed')))).toMatch(/^FreeMTG could not download the card data/);
    expect(startFailureText(new StartProblem(portInUseMessage()))).toBe(portInUseMessage());
    const other = startFailureText(new Error('EACCES: permission denied'));
    expect(other).toMatch(/^Something went wrong while FreeMTG was starting\. Start FreeMTG again\./);
    expect(other).toMatch(/restart the computer/);
    expect(other).toMatch(/\(EACCES: permission denied\)$/);
  });

  it('turns the card download log into short player lines on the waiting screen, with no web addresses or commands', () => {
    expect(waitingLine('Asking Scryfall for the bulk-data list (https://api.scryfall.com/bulk-data)...')).toBe('Asking Scryfall for the latest cards...');
    expect(waitingLine('Downloading https://data.scryfall.io/oracle-cards/oracle-cards-20261117100201.jsonl.gz (24.3 MiB)...')).toBe('Downloading the cards (24.3 MB)...');
    expect(waitingLine('Downloading https://data.scryfall.io/x.json...')).toBe('Downloading the cards...');
    expect(waitingLine('Building the local card index (streaming the bulk file)...')).toBe('Getting the cards ready...');
    expect(waitingLine('Scryfall rate limit (HTTP 429): waiting 30 s, then retrying once.')).toMatch(/^Scryfall is busy/);
    // a warning for whoever keeps the card lists, with a command to run
    expect(waitingLine('WARNING: this card data (2026-11-17T10:02:01.401+00:00) is newer than the lists of cards that are not in the game (made from 2026-11-15T10:02:07Z). New digital-only cards may be in the index. Run: npx tsx scripts/gen-excluded-lists.ts')).toBeNull();
    expect(waitingLine('Something unexpected: starting from an empty index.')).toBeNull();
  });

  it('copies data, Local Storage, and IndexedDB from legacy OpenMTG profile on first FreeMTG launch without overwriting existing FreeMTG data', () => {
    const appData = mkdtempSync(path.join(os.tmpdir(), 'freemtg-appdata-'));
    const legacy = path.join(appData, 'OpenMTG');
    const current = path.join(appData, 'FreeMTG');
    mkdirSync(path.join(legacy, 'data', 'scryfall'), { recursive: true });
    mkdirSync(path.join(legacy, 'Local Storage'), { recursive: true });
    mkdirSync(path.join(legacy, 'IndexedDB'), { recursive: true });
    writeFileSync(path.join(legacy, 'data', 'scryfall', 'cards.jsonl'), '{legacy}');
    writeFileSync(path.join(legacy, 'Local Storage', 'prefs'), 'dark');
    writeFileSync(path.join(legacy, 'IndexedDB', 'decks'), 'saved-deck');

    migrateLegacyUserData(current);
    expect(readFileSync(path.join(current, 'data', 'scryfall', 'cards.jsonl'), 'utf8')).toBe('{legacy}');
    expect(readFileSync(path.join(current, 'Local Storage', 'prefs'), 'utf8')).toBe('dark');
    expect(readFileSync(path.join(current, 'IndexedDB', 'decks'), 'utf8')).toBe('saved-deck');
    expect(existsSync(path.join(current, '.migrated-from-openmtg'))).toBe(true);

    // Subsequent launches do not overwrite FreeMTG files even if legacy changes.
    writeFileSync(path.join(current, 'data', 'scryfall', 'cards.jsonl'), '{new}');
    migrateLegacyUserData(current);
    expect(readFileSync(path.join(current, 'data', 'scryfall', 'cards.jsonl'), 'utf8')).toBe('{new}');
  });
});
