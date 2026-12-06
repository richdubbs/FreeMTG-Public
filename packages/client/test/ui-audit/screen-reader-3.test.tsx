/**
 * Screen reader outside the game table: what a player who cannot see the screen is told in the deck builder, the deck import, the deck list, the New
 * game screen, Replays, Settings and when hosting, and where the keyboard focus goes after an action or when another screen opens.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SearchResponse, ValidateResponse } from '@openmtg/server/api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App';
import { NavProvider } from '../../src/app/nav';
import { DecksProvider } from '../../src/decks/context';
import { DeckbuilderScreen } from '../../src/decks/DeckbuilderScreen';
import { DecksScreen } from '../../src/decks/DecksScreen';
import { reviewSummary } from '../../src/decks/ImportPanel';
import type { Deck } from '../../src/decks/model';
import { MemoryDeckStore } from '../../src/decks/store';
import { NewGameScreen } from '../../src/game/NewGameScreen';
import type { GameDeck, GameServices } from '../../src/game/services';
import { ReplaysScreen } from '../../src/replays/ReplaysScreen';
import { SettingsScreen } from '../../src/settings/SettingsScreen';
import { SettingsStore } from '../../src/settings/settings';
import { memoryStorage } from '../game-fixtures';
import { byName, deckFixture, fakeServer, type FakeServer } from '../decks-fixtures';
import { testEnv } from '../replays/helpers';

const NOW = '2026-11-17T12:00:00.000Z';

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderBuilder(deck: Deck, server: FakeServer = {}) {
  fakeServer(server);
  render(
    <DecksProvider store={new MemoryDeckStore([deck])} showScryfallImages={false}>
      <NavProvider>
        <DeckbuilderScreen deckId={deck.id} now={() => NOW} validateDelayMs={0} autoSearch={false} />
      </NavProvider>
    </DecksProvider>,
  );
}

const page = (names: string[], extra: Partial<SearchResponse> = {}): SearchResponse => ({
  cards: names.map((n) => byName.get(n)!),
  page: 1,
  pageSize: 20,
  total: names.length,
  ...extra,
});
const searchRegion = () => screen.getByRole('region', { name: 'Card search' });
const runSearch = () => fireEvent.click(within(searchRegion()).getByRole('button', { name: 'Search' }));
const checkNews = () => screen.getByTestId('deck-check-announcer').textContent;

describe('deck builder', () => {
  it('the number of search results is in a status that is there before the search, so it is read', async () => {
    renderBuilder(deckFixture(), { search: () => page(['Forest', 'Mountain', 'Lightning Bolt'], { total: 45 }) });
    await screen.findByDisplayValue('Gruul Test');
    const status = within(searchRegion())
      .getAllByRole('status')
      .find((s) => s.classList.contains('muted'))!;
    expect(status.textContent).toBe('');
    runSearch();
    await waitFor(() => expect(status.textContent).toBe('45 cards, page 1 of 3'));
  });

  it('a changed format check is said once, with the problem when there is one; the first answer and a re-check are not', async () => {
    const problem: ValidateResponse = {
      format: 'modern',
      checkedAs: 'modern',
      valid: false,
      status: 'illegal',
      problems: [{ kind: 'copies', severity: 'error', message: '5 copies of Lightning Bolt; at most 4.', card: 'Lightning Bolt', rules: ['CR 100.2a'] }],
    };
    const legal: ValidateResponse = { format: 'modern', checkedAs: 'modern', valid: true, status: 'legal', problems: [] };
    renderBuilder(deckFixture({ sideboard: [] }), { validate: ({ deck }) => (deck.main.find((e) => e.name === 'Lightning Bolt')!.count > 4 ? problem : legal) });
    await screen.findByText('Legal in Modern.');
    expect(checkNews()).toBe('');
    // "Re-checking…" is shown but is not a live region (it was read on every card added).
    fireEvent.click(screen.getByRole('button', { name: 'Add one Lightning Bolt' }));
    const panel = screen.getByRole('region', { name: 'Format check' });
    expect(within(panel).queryAllByRole('status')).toEqual([]);
    await waitFor(() => expect(checkNews()).toBe('Format check: Not legal in Modern: 1 problem. 5 copies of Lightning Bolt; at most 4.'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove one Lightning Bolt' }));
    await waitFor(() => expect(checkNews()).toBe('Format check: Legal in Modern.'));
  });

  it('setting a commander keeps the keyboard focus on that card instead of dropping it to the page', async () => {
    const deck = deckFixture({ format: 'commander', main: [{ name: 'Mountain', count: 10, oracleId: 'oid-mountain' }], sideboard: [], commander: [] });
    renderBuilder(deck, { search: () => page(['Krenko, Mob Boss', 'Mountain']) });
    await screen.findByDisplayValue('Gruul Test');
    runSearch();
    const set = await within(searchRegion()).findByRole('button', { name: 'Set Krenko, Mob Boss as commander' });
    set.focus();
    fireEvent.click(set);
    await waitFor(() => expect(within(searchRegion()).queryByRole('button', { name: 'Set Krenko, Mob Boss as commander' })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(within(searchRegion()).getByRole('button', { name: 'Add Krenko, Mob Boss to main deck' })));
  });
});

describe('deck import and the deck list', () => {
  it('the import review is summed up for a screen reader: what is wrong and what can be done', () => {
    const res = {
      cards: [{ name: 'Forest', count: 20, section: 'main' }],
      unknown: [
        { line: 3, count: 4, name: 'Lightnin Bolt', suggestions: ['Lightning Bolt'] },
        { line: 4, count: 2, name: 'Made Up Card', suggestions: [] },
      ],
      errors: [],
      links: [],
      ignored: 0,
    } as unknown as Parameters<typeof reviewSummary>[0];
    expect(reviewSummary(res)).toMatch(/^Check the list: 2 names were not found\. Import the \d+ cards? found, or change the list and import it again\.$/);
    expect(reviewSummary({ ...res, cards: [], unknown: [res.unknown[1]!] })).toBe('Check the list: 1 name was not found. No cards were found in the list.');
  });

  it('pressing Import deck with unknown names says so in a status, not only on screen', async () => {
    fakeServer({});
    render(
      <DecksProvider store={new MemoryDeckStore([])} showScryfallImages={false}>
        <NavProvider>
          <DecksScreen now={() => NOW} />
        </NavProvider>
      </DecksProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Import' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Decklist or deck link' }), { target: { value: '4 Lightning Bolt\n2 Made Up Card' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Import deck' }));
    await within(dialog).findByRole('region', { name: 'Import review' });
    expect(within(dialog).getAllByRole('status').map((s) => s.textContent)).toContain('Check the list: 1 name was not found. Import the 4 cards found, or change the list and import it again.');
  });

  it('the deck list message is a status that is there before the message, and Duplicate puts the focus on the copy', async () => {
    fakeServer({});
    render(
      <DecksProvider store={new MemoryDeckStore([deckFixture()])} showScryfallImages={false}>
        <NavProvider>
          <DecksScreen now={() => NOW} />
        </NavProvider>
      </DecksProvider>,
    );
    const tile = await screen.findByRole('listitem', { name: 'Gruul Test' });
    const status = screen.getAllByRole('status').find((s) => s.textContent === '')!;
    expect(status).toBeTruthy();
    const dup = within(tile).getByRole('button', { name: 'Duplicate' });
    dup.focus();
    fireEvent.click(dup);
    await waitFor(() => expect(status.textContent).toBe('Made a copy of “Gruul Test”.'));
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Copy of Gruul Test/));
  });
});

describe('settings', () => {
  it('Restore defaults says it was done, in a status a screen reader reads', () => {
    render(
      <NavProvider>
        <SettingsScreen store={new SettingsStore(memoryStorage())} />
      </NavProvider>,
    );
    const said = screen.getByRole('status', { name: 'Restore defaults status' });
    expect(said.textContent).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));
    const ask = screen.getByRole('alertdialog');
    fireEvent.click(within(ask).getByRole('button', { name: 'Restore defaults' }));
    expect(said.textContent).toMatch(/^Settings put back to the start\./);
  });
});

describe('opening another screen', () => {
  it('the focus goes to the new screen title, so it is read; not on the first screen', async () => {
    fakeServer({});
    render(<App initial={{ screen: 'home' }} />);
    expect(document.activeElement).toBe(document.body);
    const settings = within(screen.getByRole('navigation', { name: 'Main menu' })).getByRole('button', { name: 'Settings' });
    settings.focus();
    act(() => settings.click());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Settings' })), { timeout: 10_000 });
  }, 20_000);
});

describe('New game', () => {
  const red: GameDeck = { id: 'saved:red', name: 'My red deck', deck: { main: [{ name: 'Mountain', count: 60 }], sideboard: [] } };
  const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 60 }], sideboard: [] } };
  const services: GameServices = {
    listDecks: async () => [red, green],
    validateDeck: async (_deck, format): Promise<ValidateResponse> => ({ format, checkedAs: format, valid: true, status: 'legal', problems: [] }),
    compileDefs: vi.fn(async () => ({ defs: {}, failed: [], compilerVersion: 'test' })),
    newSeed: () => 'seed-1',
  };

  it('a change to what the start button can do is said: ready, or why not (a format the chosen decks cannot play)', async () => {
    render(
      <NavProvider initial={{ screen: 'newGame' }}>
        <NewGameScreen services={services} settings={new SettingsStore(memoryStorage())} />
      </NavProvider>,
    );
    const seat = (n: number) => within(screen.getByRole('region', { name: `Player ${n}` }));
    await screen.findByRole('region', { name: 'Player 1' });
    await seat(1).findByRole('option', { name: 'My red deck' });
    const news = screen.getByTestId('new-game-start-news');
    expect(news.getAttribute('role')).toBe('status');
    // Opening the screen is not news.
    expect(news.textContent).toBe('');
    await act(async () => {
      fireEvent.change(seat(1).getByRole('combobox', { name: 'Deck' }), { target: { value: 'saved:red' } });
      fireEvent.change(seat(2).getByRole('combobox', { name: 'Deck' }), { target: { value: 'saved:green' } });
    });
    await waitFor(() => expect(news.textContent).toBe('Ready: press Play vs computer to start.'));
    await act(async () => {
      fireEvent.change(screen.getAllByRole('combobox', { name: 'Format' })[0]!, { target: { value: 'commander' } });
    });
    await waitFor(() => expect(news.textContent).toBe('Cannot start yet: A chosen deck cannot be played yet (see above).'));
  });
});

describe('replays', () => {
  it('the hidden file box behind Import is not a second button or Tab stop', async () => {
    render(
      <NavProvider initial={{ screen: 'replays' }}>
        <ReplaysScreen env={testEnv()} build={null} />
      </NavProvider>,
    );
    await screen.findByText(/No replays yet/);
    expect(screen.getAllByRole('button', { name: /Import/ }).map((b) => b.textContent)).toEqual(['Import']);
    const input = screen.getByLabelText('Import replay files');
    expect(input.tabIndex).toBe(-1);
  });
});
