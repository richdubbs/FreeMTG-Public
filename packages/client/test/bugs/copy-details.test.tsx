/**
 * "Copy details" in Report a bug: a short summary to paste into a message (the version, browser or desktop app, format, deck names, turn, what the
 * player wrote and the last 50 log lines). It names no card hidden from the screen (CR 400.2) and no folder of this computer.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { appPlatform } from '../../src/app/platform';
import { BugReportDialog } from '../../src/bugs/BugReportDialog';
import { DETAILS_LOG_LINES, detailsText, plainDeckName } from '../../src/bugs/details';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { ALICE, SECRET, playGame } from '../board/fixtures';
import { hotSeatConfig } from '../game-fixtures';

const APP = { version: '1.2.3', commit: 'abc1234' };

describe('the details text', () => {
  const game = playGame(8);
  const aliceViews = game.captured.filter((c) => c.view.viewer === ALICE);
  const last = aliceViews[aliceViews.length - 1]!;

  it('names the version, app, format, decks and turn, then the last 50 log lines oldest first', () => {
    expect(last.view.log.length).toBeGreaterThan(DETAILS_LOG_LINES);
    const text = detailsText({
      view: last.view, app: APP, platform: 'desktop', format: 'standard',
      decks: [{ player: 'Alice', deck: 'Red Deck' }, { player: 'Bob', deck: 'Blue Deck' }], words: 'Shock did no damage', card: 'Shock',
    });
    const lines = text.trimEnd().split('\n');
    expect(lines[0]).toBe('FreeMTG 1.2.3 (build abc1234), desktop app');
    expect(lines[1]).toBe('Format: Standard');
    expect(lines[2]).toBe('Decks: Alice: Red Deck; Bob: Blue Deck');
    expect(lines[3]).toMatch(/^Turn \d+, (Alice|Bob)'s turn\. Life: Alice \d+, Bob \d+\.$/);
    expect(lines[4]).toBe('What happened: Shock did no damage');
    expect(lines[5]).toBe('Card: Shock');
    expect(lines[6]).toBe('Last 50 log lines, oldest first:');
    expect(lines.slice(7)).toEqual(last.view.log.slice(-DETAILS_LOG_LINES).map((e) => `T${e.turn}  ${e.text}`));
  });

  it("never names a card in the opponent's hand", () => {
    expect(last.state.log.some((e) => e.privateText?.text.includes(SECRET))).toBe(true);
    const text = detailsText({ view: last.view, app: APP, platform: 'browser', format: null, decks: [] });
    expect(text).not.toContain(SECRET);
    expect(text).toContain('Format: not known on this screen');
    expect(text).toContain('Decks: not known on this screen');
  });

  it('cuts a folder off a deck name', () => {
    expect(plainDeckName('C:\\Users\\Someone\\Decks\\Goblins.dek')).toBe('Goblins.dek');
    expect(plainDeckName('/home/someone/goblins.txt')).toBe('goblins.txt');
    expect(plainDeckName('Mono Red')).toBe('Mono Red');
  });

  it('tells the desktop app from a browser by its user agent', () => {
    expect(appPlatform('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 FreeMTG/1.0 Chrome/130 Electron/33.0.0 Safari/537.36')).toBe('desktop');
    expect(appPlatform('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130 Safari/537.36')).toBe('browser');
  });
});

describe('the Copy details button', () => {
  function open(copy: (t: string) => Promise<boolean>) {
    const conn = new LocalConnection({ ...hotSeatConfig('copy-details'), options: { startingLife: 20, skipMulligans: true, startingPlayer: 'p1' } });
    render(
      <BugReportDialog
        connection={conn}
        view={conn.view()}
        context={{ app: APP }}
        environment={() => ({ app: APP, browser: { userAgent: 'test' }, settings: {} as never, errors: [] })}
        setup={{ format: 'casual', seats: [{ name: 'Alice' }, { name: 'Bob' }], deckNames: ['Burn', 'D:\\decks\\Bears'] }}
        platform="browser"
        copy={copy}
        onClose={() => {}}
      />,
    );
    return within(screen.getByRole('dialog', { name: 'Report a bug' }));
  }

  it('copies the summary with the words written so far and says what it copied', async () => {
    const copy = vi.fn(() => Promise.resolve(true));
    const d = open(copy);
    fireEvent.change(d.getByRole('textbox', { name: 'What happened, and what did you expect?' }), { target: { value: 'It skipped my draw' } });
    await act(async () => {
      fireEvent.click(d.getByRole('button', { name: 'Copy details' }));
    });
    const text = (copy.mock.calls[0] as unknown as [string])[0];
    expect(text).toContain('FreeMTG 1.2.3 (build abc1234), browser');
    expect(text).toContain('Format: Casual');
    expect(text).toContain('Decks: Alice: Burn; Bob: Bears');
    expect(text).not.toContain('decks\\');
    expect(text).toContain('What happened: It skipped my draw');
    expect(d.getByRole('status').textContent).toMatch(/^Copied the version, format, decks, turn and the last \d+ log lines?\. Paste it into a message\./);
  });

  it('works before anything is written (the save button needs words, copying does not)', async () => {
    const copy = vi.fn(() => Promise.resolve(false));
    const d = open(copy);
    expect((d.getByRole('button', { name: 'Copy details' }) as HTMLButtonElement).disabled).toBe(false);
    await act(async () => {
      fireEvent.click(d.getByRole('button', { name: 'Copy details' }));
    });
    expect(d.getByRole('status').textContent).toBe('Could not copy: this browser said no. Save report makes a file instead.');
  });
});
