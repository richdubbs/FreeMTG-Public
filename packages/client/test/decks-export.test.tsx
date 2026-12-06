/** Deck export: the names Arena and MTGO read for multi-face cards, and the notes after Copy and Download (what format, which file, where to load it). */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CardDetailResponse } from '@openmtg/server/api';
import { DecksProvider, type DecksApi } from '../src/decks/context';
import { ExportPanel } from '../src/decks/ExportPanel';
import { exportDeck, exportName } from '../src/decks/textio';
import { deckFixture } from './decks-fixtures';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LAYOUTS: Record<string, string> = {
  'Fire // Ice': 'split',
  'Commit // Memory': 'split',
  'Delver of Secrets // Insectile Aberration': 'transform',
  'Bonecrusher Giant // Stomp': 'adventure',
  'Valki, God of Lies // Tibalt, Cosmic Impostor': 'modal_dfc',
  'Kitsune Mystic // Autumn-Tail, Kitsune Sage': 'flip',
  Mountain: 'normal',
};

const deck = deckFixture({
  name: 'Faces',
  format: 'casual',
  main: [
    { name: 'Fire // Ice', count: 4 },
    { name: 'Delver of Secrets // Insectile Aberration', count: 4 },
    { name: 'Bonecrusher Giant // Stomp', count: 2, printing: { set: 'eld', number: '115' } },
    { name: 'Kitsune Mystic // Autumn-Tail, Kitsune Sage', count: 1 },
    { name: 'Mountain', count: 9 },
  ],
  sideboard: [
    { name: 'Commit // Memory', count: 1 },
    { name: 'Valki, God of Lies // Tibalt, Cosmic Impostor', count: 1 },
  ],
  commander: [],
  companion: [],
});
const layouts = new Map(Object.entries(LAYOUTS));

describe('exportName', () => {
  it('keeps both halves of a split card (one slash for MTGO) and writes other multi-face cards by their front face', () => {
    expect(exportName('Fire // Ice', 'arena', 'split')).toBe('Fire // Ice');
    expect(exportName('Fire // Ice', 'mtgo', 'split')).toBe('Fire/Ice');
    expect(exportName('Delver of Secrets // Insectile Aberration', 'arena', 'transform')).toBe('Delver of Secrets');
    expect(exportName('Bonecrusher Giant // Stomp', 'mtgo', 'adventure')).toBe('Bonecrusher Giant');
  });

  it('keeps the full name in plain text and when the layout is not known', () => {
    expect(exportName('Delver of Secrets // Insectile Aberration', 'plain', 'transform')).toBe('Delver of Secrets // Insectile Aberration');
    expect(exportName('Delver of Secrets // Insectile Aberration', 'arena', undefined)).toBe('Delver of Secrets // Insectile Aberration');
  });
});

describe('exportDeck with card layouts', () => {
  it('Arena: front faces, split cards whole, printing kept', () => {
    expect(exportDeck(deck, 'arena', layouts)).toBe(
      'About\nName Faces\n\nDeck\n4 Fire // Ice\n4 Delver of Secrets\n2 Bonecrusher Giant (ELD) 115\n1 Kitsune Mystic\n9 Mountain\n\nSideboard\n1 Commit // Memory\n1 Valki, God of Lies\n',
    );
  });

  it('MTGO: split cards with one slash, front faces', () => {
    expect(exportDeck(deck, 'mtgo', layouts)).toBe('4 Fire/Ice\n4 Delver of Secrets\n2 Bonecrusher Giant\n1 Kitsune Mystic\n9 Mountain\n\n1 Commit/Memory\n1 Valki, God of Lies\n');
  });

  it('plain text keeps the full names', () => {
    expect(exportDeck(deck, 'plain', layouts)).toContain('4 Delver of Secrets // Insectile Aberration\n');
  });
});

function fakeApi(): DecksApi {
  const card = vi.fn(async (name: string): Promise<CardDetailResponse> => {
    const layout = LAYOUTS[name];
    if (!layout) throw new Error('unknown');
    return {
      card: { name, oracleId: `oid-${name}`, layout, manaValue: 0, colors: [], colorIdentity: [], faces: [], legalities: {}, automation: 'full' },
      compiled: { faces: [], compilerVersion: 'test' },
      manualParts: [],
    };
  });
  return { card } as unknown as DecksApi;
}

describe('ExportPanel', () => {
  const renderPanel = () =>
    render(
      <DecksProvider api={fakeApi()}>
        <ExportPanel deck={deck} onClose={() => undefined} />
      </DecksProvider>,
    );
  const text = () => (screen.getByLabelText('Exported decklist') as HTMLTextAreaElement).value;

  it('writes the names Arena reads once the cards are looked up', async () => {
    renderPanel();
    await waitFor(() => expect(text()).toContain('\n4 Delver of Secrets\n'));
  });

  it('Copy says which deck, which format and where to paste it; switching format clears the note', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    renderPanel();
    fireEvent.click(screen.getByLabelText('MTGO'));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy' })));
    expect(screen.getByRole('status').textContent).toBe('Copied “Faces” as MTGO text. Paste it into Magic Online or Import in FreeMTG.');
    fireEvent.click(screen.getByLabelText('Plain text'));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('Download names the file, the format, where it goes and how to load it again', () => {
    // jsdom has no object URLs; the panel's revoke runs on a timer after the test, so these stay for the file.
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download .txt' }));
    expect(screen.getByRole('status').textContent).toBe(
      'Saving “Faces (arena).txt” (Arena text) to your Downloads folder, or where you choose if asked. To load it again: Decks, Import, Upload a file.',
    );
  });
});
