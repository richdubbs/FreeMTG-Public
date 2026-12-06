// @vitest-environment jsdom
/**
 * The deckbuilder on a phone: the deck banners keep the card name readable (the always-shown buttons take their own row), the buttons are big enough
 * for a finger, the empty-section hint names a tap, and Search closes the on-screen keyboard so the results under the form can be seen.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { DecksProvider } from '../src/decks/context';
import { DeckbuilderScreen } from '../src/decks/DeckbuilderScreen';
import { MemoryDeckStore } from '../src/decks/store';
import { deckFixture, fakeServer } from './decks-fixtures';

const css = readFileSync(path.resolve(__dirname, '..', 'src', 'decks', 'decks.css'), 'utf8');

/** Every block of `@media (<query>) {` in the file, joined. */
function media(query: string): string {
  const out: string[] = [];
  let at = css.indexOf(`@media (${query}) {`);
  while (at >= 0) {
    let depth = 0;
    for (let i = css.indexOf('{', at); i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}' && --depth === 0) {
        out.push(css.slice(at, i + 1));
        break;
      }
    }
    at = css.indexOf(`@media (${query}) {`, at + 1);
  }
  return out.join('\n');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('deckbuilder on a phone: layout', () => {
  it('on a touch phone the banner buttons wrap to a row of their own, so the card name keeps the first row', () => {
    const phone = media('hover: none) and (max-width: 640px');
    expect(phone).toMatch(/\.deck-card-line\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(phone).toMatch(/\.deck-card-actions\s*\{[^}]*flex:\s*1 0 100%/);
  });

  it('on a touch screen the banner buttons and the "+ Side" / "Commander" buttons are at least 36px high and 40px wide', () => {
    const touch = media('hover: none');
    const m = /\.deck-card-actions button,\s*\.deck-mini\s*\{([^}]*)\}/.exec(touch);
    expect(m).not.toBeNull();
    expect(m![1]).toMatch(/min-height:\s*36px/);
    expect(m![1]).toMatch(/min-width:\s*40px/);
    // It comes after the base rule that sets min-width: 0, so it wins.
    expect(css.indexOf('.deck-card-actions button,\n  .deck-mini {')).toBeGreaterThan(css.indexOf('.deck-card-actions button {'));
    expect(css.indexOf('.deck-card-actions button,\n  .deck-mini {')).toBeGreaterThan(css.indexOf('.deck-mini {'));
  });
});

function renderBuilder() {
  const deck = deckFixture({ main: [], sideboard: [] });
  fakeServer({});
  render(
    <DecksProvider store={new MemoryDeckStore([deck])} showScryfallImages={false}>
      <NavProvider>
        <DeckbuilderScreen deckId={deck.id} now={() => '2026-11-17T12:00:00.000Z'} validateDelayMs={0} autoSearch={false} />
      </NavProvider>
    </DecksProvider>,
  );
}

const stubPointer = (coarse: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q.includes('pointer: coarse'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

describe('deckbuilder on a phone: behaviour', () => {
  it('an empty section says to tap or click a search result, not to drag (a finger cannot drag a banner)', async () => {
    renderBuilder();
    const main = await screen.findByRole('region', { name: /main deck/i });
    expect(main.textContent).toContain('Tap or click a search result to add it, or move a card here from another section.');
    expect(main.textContent).not.toMatch(/drag/i);
  });

  it('Search on a touch screen closes the keyboard (the box loses focus) so the results are not under it; the search box asks the keyboard for a Search key', async () => {
    stubPointer(true);
    renderBuilder();
    const box = (await screen.findByLabelText('Name or rules text')) as HTMLInputElement;
    expect(box.getAttribute('enterkeyhint')).toBe('search');
    box.focus();
    fireEvent.change(box, { target: { value: 'bolt' } });
    fireEvent.submit(box);
    await waitFor(() => expect(document.activeElement).not.toBe(box));
  });

  it('Search with a mouse keeps the focus in the box', async () => {
    stubPointer(false);
    renderBuilder();
    const region = await screen.findByRole('region', { name: 'Card search' });
    const box = within(region).getByLabelText('Name or rules text') as HTMLInputElement;
    box.focus();
    fireEvent.change(box, { target: { value: 'bolt' } });
    fireEvent.submit(box);
    expect(document.activeElement).toBe(box);
  });
});
