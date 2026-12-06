/** Deck screens: the MTGO commander reading, rename against another tab, deck headers, the search toggles. */
import { describe, expect, it } from 'vitest';
import { withCheckedSections } from '../../src/decks/ImportPanel';
import { emptyDeck, withSideboardReading, type Deck } from '../../src/decks/model';

const NOW = '2026-11-14T00:00:00.000Z';
const mtgo = (): Deck => ({
  ...emptyDeck('mtgo-cmd', 'commander', NOW, 'd1'),
  main: [{ name: 'Sol Ring', count: 1 }, { name: 'Plains', count: 98 }],
  sideboard: [{ name: "Atraxa, Praetors' Voice", count: 1 }],
});

describe('an MTGO Commander list plays as the deck check reads it', () => {
  it('the commander read from the sideboard moves to the Commander section', () => {
    const d = withSideboardReading(mtgo(), { commanders: ["Atraxa, Praetors' Voice"] });
    expect(d.commander).toEqual([{ name: "Atraxa, Praetors' Voice", count: 1 }]);
    expect(d.sideboard).toEqual([]);
  });

  it('a deck that already has a commander, or no reading, is unchanged', () => {
    const withCommander = { ...mtgo(), commander: [{ name: 'Krenko, Mob Boss', count: 1 }] };
    expect(withSideboardReading(withCommander, { commanders: ["Atraxa, Praetors' Voice"] })).toBe(withCommander);
    const d = mtgo();
    expect(withSideboardReading(d, undefined)).toBe(d);
  });

  it('the import asks the deck check and saves the commander in its section', async () => {
    const api = { validate: async () => ({ format: 'commander', checkedAs: 'commander', valid: true, status: 'legal' as const, problems: [], fromSideboard: { commanders: ["Atraxa, Praetors' Voice"] } }) };
    const d = await withCheckedSections(api, mtgo());
    expect(d.commander.map((e) => e.name)).toEqual(["Atraxa, Praetors' Voice"]);
    // A casual deck is not asked about.
    const casual = { ...mtgo(), format: 'casual' };
    expect(await withCheckedSections(api, casual)).toBe(casual);
    // A failed check changes nothing.
    const failing = { validate: async () => Promise.reject(new Error('offline')) };
    const m = mtgo();
    expect(await withCheckedSections(failing, m)).toBe(m);
  });
});

describe('Rename changes only the name of the deck as it is stored now', () => {
  it('cards another tab added survive a rename from an older list', async () => {
    const { MemoryDeckStore, renameDeck } = await import('../../src/decks/store');
    const store = new MemoryDeckStore();
    const old: Deck = { ...emptyDeck('Shared', 'casual', NOW, 's1'), main: [{ name: 'Lightning Bolt', count: 4 }, { name: 'Mountain', count: 20 }] };
    await store.put(old, null);
    // Another tab adds 4 Shock.
    await store.put({ ...old, main: [...old.main, { name: 'Shock', count: 4 }], updatedAt: '2026-11-14T00:01:00.000Z' }, old.updatedAt);
    // This tab still lists `old` and renames it.
    await renameDeck(store, old.id, 'Shared renamed', '2026-11-14T00:02:00.000Z');
    const d = await store.get(old.id);
    expect(d?.name).toBe('Shared renamed');
    expect(d?.main.map((e) => e.name)).toEqual(['Lightning Bolt', 'Mountain', 'Shock']);
    await store.delete(old.id);
    await expect(renameDeck(store, old.id, 'x', NOW)).rejects.toThrow(/deleted in another tab/);
  });
});

describe('the New game note counts one sideboard card in the singular', () => {
  it('"The sideboard (1 card)"', async () => {
    const { deckNotes } = await import('../../src/game/config');
    expect(deckNotes({ main: [{ name: 'Mountain', count: 20 }], sideboard: [{ name: 'Pyroclasm', count: 1 }] })[0]).toMatch(/^The sideboard \(1 card\) stays/);
  });
});

describe('an empty search says which automatic filter hid the cards', () => {
  it('commander identity and legality are named', async () => {
    const { noCardsText } = await import('../../src/decks/SearchPanel');
    expect(noCardsText(true, true, 'Commander')).toBe("No cards found within your commander's color identity and legal in Commander: change this in Filters.");
    expect(noCardsText(false, true, 'Modern')).toBe('No cards found legal in Modern: change this in Filters.');
    expect(noCardsText(false, false, 'Casual')).toBe('No cards found.');
  });
});

describe('a Magic Workstation .dec file is named from its NAME field', () => {
  it('"// NAME : MWS Burn"', async () => {
    const { readDeckHeader } = await import('../../src/decks/textio');
    expect(readDeckHeader('// Deck file for Magic Workstation\n// NAME : MWS Burn\n// CREATOR : someone\n4 [M10] Lightning Bolt').name).toBe('MWS Burn');
    // No NAME field: the file type line and the creator are not names (the file name is used).
    expect(readDeckHeader('// Deck file for Magic Workstation\n// CREATOR : someone\n4 [M10] Lightning Bolt').name).toBeUndefined();
    // A plain leading comment still names the deck.
    expect(readDeckHeader('// My Burn\n4 Lightning Bolt').name).toBe('My Burn');
  });
});

describe('the color toggles always make a search that can run', () => {
  it('C and the colors turn each other off', async () => {
    const { toggleLetter } = await import('../../src/decks/searchQuery');
    expect(toggleLetter('RG', 'C')).toBe('C');
    expect(toggleLetter('C', 'R')).toBe('R');
    expect(toggleLetter('R', 'G')).toBe('RG');
    expect(toggleLetter('RG', 'G')).toBe('R');
    expect(toggleLetter('C', 'C')).toBe('');
  });
});

describe('a saved MTGO Commander deck is offered to New game with its commander', () => {
  it('savedDecks plays the deck as the format check reads it, without changing the stored deck', async () => {
    const { MemoryDeckStore } = await import('../../src/decks/store');
    const { savedDecks } = await import('../../src/game/services');
    const store = new MemoryDeckStore([mtgo()]);
    const api = { validate: async () => ({ format: 'commander', checkedAs: 'commander', valid: true, status: 'legal' as const, problems: [], fromSideboard: { commanders: ["Atraxa, Praetors' Voice"] } }) };
    const [d] = await savedDecks(store, api);
    expect(d!.deck.commander).toEqual([{ name: "Atraxa, Praetors' Voice", count: 1 }]);
    expect(d!.deck.sideboard).toEqual([]);
    expect((await store.get('d1'))!.sideboard).toHaveLength(1);
  });
});
