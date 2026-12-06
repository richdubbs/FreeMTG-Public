/**
 * Buttons that showed only a small picture or symbol and named themselves only in hover text, which the app removes and touch players never see:
 * each now shows a short word, keeps its spoken name, carries no hover text, and is finger-sized.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { App, preloadScreens } from '../../src/app/App';
import { GameBoard } from '../../src/board';
import { DecksProvider } from '../../src/decks/context';
import { MemoryDeckStore } from '../../src/decks/store';
import { ReplayBar } from '../../src/replays/viewer/ReplayBar';
import { playGame } from '../board/fixtures';
import { cssOf } from '../css-rules';
import { deckFixture } from '../decks-fixtures';
import { tableState, viewOf } from '../m12-board/fixtures';

beforeAll(() => preloadScreens(), 120_000);

/** The text a sighted player sees on a button (symbols marked aria-hidden are drawn too, but are not words). */
const visibleWords = (b: HTMLElement) => b.textContent!.replace(/[^A-Za-z ]+/g, ' ').replace(/\s+/g, ' ').trim();

describe('picture-only buttons get a visible word', () => {
  it('the deck tile: Rename, Duplicate, Export and Delete each say their name under the picture, with no hover text', async () => {
    render(
      <DecksProvider store={new MemoryDeckStore([deckFixture({ id: 'a', name: 'Burn' })])}>
        <App initial={{ screen: 'decks' }} />
      </DecksProvider>,
    );
    const tile = await screen.findByRole('listitem', { name: 'Burn' });
    for (const name of ['Rename', 'Duplicate', 'Export', 'Delete']) {
      const b = within(tile).getByRole('button', { name });
      expect(visibleWords(b)).toBe(name);
      expect(b.hasAttribute('title')).toBe(false);
    }
    // Back on the Decks title bar says "Back" beside its arrow.
    expect(visibleWords(screen.getByRole('button', { name: 'Back' }))).toBe('Back');
    // Export still opens the export panel.
    fireEvent.click(within(tile).getByRole('button', { name: 'Export' }));
    expect(await screen.findByRole('dialog', { name: /Export/ })).toBeTruthy();
  });

  it('the deck tile buttons and Back are finger-sized and keep their words on one line', () => {
    const css = cssOf('decks/decks.css');
    const rule = (sel: string) => css.slice(css.lastIndexOf(`${sel} {`)).split('}')[0]!;
    expect(rule('.deck-tile-actions .deck-icon-button')).toMatch(/min-height: 44px/);
    expect(rule('.deck-tile-actions .deck-icon-button')).toMatch(/min-width: 44px/);
    expect(rule('.deck-icon-word')).toMatch(/white-space: nowrap/);
    expect(rule('.deck-titlebar .deck-back')).toMatch(/width: auto !important/);
    expect(rule('.deck-titlebar .deck-back')).toMatch(/min-height: 44px/);
  });

  it('the replay buttons say Previous turn, Step back, Play, Step forward and Next turn, with no hover text', () => {
    const state = {
      label: 'Turn 1',
      playable: true,
      playing: false,
      position: 3,
      last: 10,
      speed: 1,
      ticks: [],
      markers: [],
      valueText: 'action 3 of 10',
    };
    const controller = { subscribe: () => () => {}, state: () => state, toggle() {}, step() {}, previousTurn() {}, nextTurn() {}, seek() {}, setSpeed() {} };
    render(<ReplayBar controller={controller as never} />);
    const bar = screen.getByRole('group', { name: 'Replay controls' });
    for (const [name, word] of [
      ['Previous turn', 'Previous turn'],
      ['Step back', 'Step back'],
      ['Play', 'Play'],
      ['Step forward', 'Step forward'],
      ['Next turn', 'Next turn'],
    ] as const) {
      const b = within(bar).getByRole('button', { name });
      expect(visibleWords(b)).toBe(word);
      expect(b.hasAttribute('title')).toBe(false);
      expect(b.hasAttribute('aria-keyshortcuts')).toBe(true);
    }
    expect(cssOf('replays/viewer/replay.css')).toMatch(/\.replay-transport button \{[^}]*min-height: 44px/);
  });

  it('the log close button says Close', () => {
    const game = playGame(4);
    const last = game.captured[game.captured.length - 1]!;
    render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    expect(visibleWords(screen.getByRole('button', { name: 'Close the log' }))).toBe('Close');
  });

  it('the shared table zoom buttons have the word Zoom beside them', () => {
    render(<GameBoard view={viewOf(tableState(4), 'p1')} tableLayout="shared" />);
    const out = screen.getByRole('button', { name: 'Zoom out (-)' });
    const inn = screen.getByRole('button', { name: 'Zoom in (+)' });
    expect(out.previousElementSibling?.textContent?.trim()).toBe('Zoom');
    expect(out.nextElementSibling).toBe(inn);
    expect(out.textContent).toContain('−');
    expect(inn.textContent).toContain('+');
  });

  it('the overlay close buttons and the order arrows carry their words in the markup', () => {
    // Small static checks for places that need a hosted game, an online game or a scry to reach (the scry order is played in look-order-stage).
    const src = (f: string) => cssOf(f);
    expect(src('online/OnlineGamePanel.tsx')).toMatch(/<span aria-hidden="true">×<\/span> Close/);
    expect(src('hosted/game/Chat.tsx')).toMatch(/<span aria-hidden="true">×<\/span> Close/);
    expect(src('game/GameOver.tsx')).toMatch(/<span aria-hidden="true">×<\/span> Dismiss/);
    expect(src('prompts/ChoicePrompts.tsx')).toMatch(/<span aria-hidden="true">◀<\/span> Earlier/);
    expect(src('prompts/ChoicePrompts.tsx')).toMatch(/Later <span aria-hidden="true">▶<\/span>/);
    expect(src('decks/SearchPanel.tsx')).toMatch(/<span className="deck-clear-word">Clear<\/span>/);
  });
});
