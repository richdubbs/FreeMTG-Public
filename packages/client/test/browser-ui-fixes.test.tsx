/**
 * Browser app layout and wording: the top bar fits phone and tablet widths, a dialog keeps its keys when its focused button is disabled, a search the
 * server cannot read clears the old results, the update result is written for a player, and messages that quote a typed name wrap it.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import type { SearchResponse, UpdateResult } from '@openmtg/server/api';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App, preloadScreens } from '../src/app/App';
import { NavProvider } from '../src/app/nav';
import { Modal } from '../src/decks/chrome';
import { DecksProvider } from '../src/decks/context';
import { DeckbuilderScreen } from '../src/decks/DeckbuilderScreen';
import { MemoryDeckStore } from '../src/decks/store';
import { UpdatePanel } from '../src/screens/UpdatePanel';
import { cssOf } from './css-rules';
import { byName, deckFixture, fakeServer } from './decks-fixtures';
import { stubFetch } from './helpers';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The body of the first block that starts with `head` in a stylesheet. */
function block(css: string, head: string): string {
  const start = css.indexOf(`${head} {`);
  if (start < 0) return '';
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
  }
  return '';
}

describe('top bar width', () => {
  const css = cssOf('app/app.css');
  it('switches to the compact bar before the full bar (906 px at 16 px text) is wider than the bar, at any text size', () => {
    // the bar measures itself (TopNav `fitNav` sets `data-fit`), so it follows the text size and the tabs; the rules for each level are in app.css
    expect(css).toContain(".app-nav:is([data-fit='1'], [data-fit='2'], [data-fit='3']) .app-nav-name {\n  display: none;");
    expect(css).not.toContain('@media (max-width: 720px)');
  });
  it('keeps every tab\'s name on screen at phone width (small, under its icon)', () => {
    expect(block(css, '@container app-nav (max-width: 27.5rem)')).not.toMatch(/span\s*\{[^}]*clip/);
  });
  it('lets the text boxes and details of Settings and About shrink to a phone screen', () => {
    expect(cssOf('settings/settings.css')).toMatch(/\.settings-field input\[type='text'\]\s*\{\s*min-width:\s*0;/);
    const screens = cssOf('screens/screens.css');
    expect(block(screens, '.about dl')).toMatch(/grid-template-columns:\s*max-content minmax\(0, 1fr\)/);
    expect(block(screens, '.about-credits-text')).toMatch(/min-width:\s*0/);
  });
});

describe('dialog keys after the focus drops to the page', () => {
  function Harness({ onClose }: { onClose: () => void }) {
    const [busy, setBusy] = useState(false);
    return (
      <Modal label="Import decks" onClose={onClose}>
        <button type="button" disabled={busy} onClick={() => setBusy(true)}>
          Import deck
        </button>
      </Modal>
    );
  }

  it('Escape still closes the dialog when its focused button became disabled', () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const button = screen.getByRole('button', { name: 'Import deck' });
    button.focus();
    act(() => button.blur()); // what a browser does when the focused button is disabled
    fireEvent.click(button);
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(document.activeElement).toBe(document.body);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Tab brings the focus back into the dialog', () => {
    render(<Harness onClose={() => undefined} />);
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('a key typed inside the page with no dialog open is left alone', () => {
    const onClose = vi.fn();
    const { unmount } = render(<Harness onClose={onClose} />);
    unmount();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('import dialog focus', () => {
  beforeAll(() => preloadScreens(), 120_000);

  it('returns the focus to the Import deck button when a failed read ends', async () => {
    fakeServer({ resolve: () => ({ status: 400, body: { error: 'No cards were found in the list' } }) });
    render(
      <DecksProvider store={new MemoryDeckStore()}>
        <App initial={{ screen: 'decks' }} />
      </DecksProvider>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Decks' });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.change(screen.getByLabelText('Decklist or deck link'), { target: { value: 'asdf' } });
    const button = within(screen.getByRole('region', { name: 'Import a deck' })).getByRole('button', { name: 'Import deck' });
    button.focus();
    fireEvent.click(button);
    act(() => button.blur()); // the browser drops the focus of the button disabled while the list is read
    await within(screen.getByRole('region', { name: 'Import a deck' })).findByRole('alert');
    await waitFor(() => expect(document.activeElement).toBe(button));
  });
});

describe('a plain search the server cannot read', () => {
  const page = (cards: string[]): SearchResponse => ({ cards: cards.map((n) => byName.get(n)!), page: 1, pageSize: 20, total: cards.length });

  it('marks the previous results as the previous search and says so as a search to correct', async () => {
    const message = 'The search has an opening quote without a closing one';
    fakeServer({ searchError: (p) => (p.get('q')?.includes('"') ? message : null), search: () => page(['Lightning Bolt']) });
    render(
      <DecksProvider store={new MemoryDeckStore([deckFixture()])} showScryfallImages={false}>
        <NavProvider>
          <DeckbuilderScreen deckId="deck-1" validateDelayMs={0} autoSearch={false} />
        </NavProvider>
      </DecksProvider>,
    );
    await screen.findByDisplayValue('Gruul Test');
    const s = screen.getByRole('region', { name: 'Card search' });
    fireEvent.change(within(s).getByLabelText('Name or rules text'), { target: { value: 'bolt' } });
    fireEvent.click(within(s).getByRole('button', { name: 'Search' }));
    await within(s).findByText('1 card');
    expect(within(s).getByRole('list', { name: 'Search results' })).toBeTruthy();

    fireEvent.change(within(s).getByLabelText('Name or rules text'), { target: { value: '"unclosed' } });
    fireEvent.click(within(s).getByRole('button', { name: 'Search' }));
    const alert = await within(s).findByRole('alert');
    expect(alert.textContent).toBe(`This search can't run: ${message}`);
    expect(within(s).getByText(/^Previous search: 1 card$/)).toBeTruthy();
    expect(within(s).queryByRole('list', { name: 'Search results' })).toBeNull();
    expect(within(s).getByRole('list', { name: 'Results of the previous search' })).toBeTruthy();
    // the Advanced drawer keeps showing only its own (Scryfall query) errors
    expect(within(s.querySelector('#deck-advanced-drawer') as HTMLElement).queryByText(message)).toBeNull();
  });
});

describe('update result wording', () => {
  it('says the card data is up to date in plain words', async () => {
    const result: UpdateResult = {
      outcome: 'current',
      offline: false,
      cardData: { state: 'current', detail: 'The card data is already up to date (last downloaded 2026-11-13 at 03:56 UTC). It is checked at most once a day' },
      cardsAdded: 0,
      newCards: [],
      pack: { state: 'notConfigured', installed: null },
      templates: { before: 0, after: 0, added: 0 },
      coverage: { before: null, after: null, afterPending: false },
      delta: { newlyAutomated: 0, lessAutomated: 0, stillManual: 0 },
      needsNewer: { count: 0, names: [] },
      refusedForYourText: 0,
    };
    const job = { id: 1, state: 'done', phase: null, startedAt: '2026-11-13T04:00:00Z', finishedAt: '2026-11-13T04:00:01Z', log: [], progress: null, result };
    stubFetch(() => ({ status: 200, body: { packConfigured: false, packUrl: null, job } }));
    render(<UpdatePanel />);
    const line = await screen.findByText(/already up to date/);
    expect(line.textContent).toBe('The card data is already up to date (last downloaded 2026-11-13 at 03:56 UTC). It is checked at most once a day.');
    expect(document.body.textContent).not.toMatch(/--force|Already current/);
  });
});

describe('messages that quote a typed name', () => {
  it('wrap a long name with no spaces instead of widening the page', () => {
    const decks = cssOf('decks/decks.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = /([^{}]+)\{\s*overflow-wrap:\s*anywhere;?\s*\}/.exec(decks);
    const selectors = rule?.[1]!.split(',').map((x) => x.trim()) ?? [];
    expect(selectors).toEqual(expect.arrayContaining(['.deck-message', '.deck-notice', '.deck-error', '.deck-modal']));
    expect(cssOf('replays/replays.css')).toMatch(/\.replays-message,\s*\.replays-error\s*\{\s*overflow-wrap:\s*anywhere;/);
  });
});
