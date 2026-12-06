/**
 * The log's "Copy as text" button: copies the lines the log shows (every one, not only the collapsed latest ones), oldest first, under a heading with
 * the app's version, whose screen it is, the turn and the life totals. A copied log holds only what the screen's view holds, so a card in the
 * opponent's hand is never named in it (CR 400.2).
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { COLLAPSED_ENTRIES, logAsText } from '../../src/board/GameLog';
import { ALICE, SECRET, playGame } from './fixtures';

describe('copying the game log as text', () => {
  const game = playGame(8);
  const aliceViews = game.captured.filter((c) => c.view.viewer === ALICE);
  const last = aliceViews[aliceViews.length - 1]!;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts with the version, the screen it was seen on, the turn and life, then every line oldest first', () => {
    const text = logAsText(last.view, last.view.log, { version: '1.2.3', commit: 'abc1234' });
    const lines = text.trimEnd().split('\n');
    expect(lines[0]).toBe('FreeMTG 1.2.3 (build abc1234)');
    expect(lines[1]).toBe('Seen by: Alice');
    expect(lines[2]).toMatch(/^Turn \d+, (Alice|Bob)'s turn\. Life: Alice \d+, Bob \d+\.$/);
    expect(lines[3]).toBe(`${last.view.log.length} log lines, oldest first:`);
    expect(lines.slice(4)).toEqual(last.view.log.map((e) => `T${e.turn}  ${e.text}`));
  });

  it("never names a card hidden from the screen (Bob's draws read 'Bob draws a card.')", () => {
    // The full game log knows what Bob drew; Alice's view does not.
    const full = last.state.log.some((e) => e.privateText?.text.includes(SECRET));
    expect(full).toBe(true);
    const text = logAsText(last.view, last.view.log);
    expect(text).not.toContain(SECRET);
    expect(text).toContain('Bob draws a card.');
  });

  it('the button copies every line the filter keeps, not only the latest shown, and says so on screen', async () => {
    expect(last.view.log.length).toBeGreaterThan(COLLAPSED_ENTRIES);
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = (writeText.mock.calls[0] as unknown as [string])[0];
    expect(copied.trimEnd().split('\n').length).toBe(4 + last.view.log.length);
    expect(copied).not.toContain(SECRET);
    expect(screen.getByText(new RegExp(`^Copied all ${last.view.log.length} lines`))).toBeTruthy();
  });

  it('with a find term, copies only the matching lines', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    fireEvent.change(screen.getByLabelText('Find a card or words in the log'), { target: { value: 'Test Bear' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    });
    const body = (writeText.mock.calls[0] as unknown as [string])[0].trimEnd().split('\n').slice(4);
    expect(body.length).toBeGreaterThan(0);
    for (const l of body) expect(l).toContain('Test Bear');
    expect(screen.getByText(/shown by the filter/)).toBeTruthy();
  });

  it('says what to do instead when the browser cannot copy', () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    expect(screen.getByText(/cannot copy\. Use Report a bug/)).toBeTruthy();
  });
});
