/**
 * Built-in curated decks offered in the deck picker dropdowns (Nauctis Standard & Commander decks, plus Strong Bracket 3 upgraded Commander precons for
 * each Face and Sub-commander of 2025–2026). Loaded on first use in its own chunk so initial page startup stays instant.
 */
import type { DeckEntry } from '@openmtg/server/api';
import type { GameDeck } from './services';

export type CuratedRow =
  | {
      id: string;
      name: string;
      format: 'standard' | 'commander';
      kind: 'nauctis-standard' | 'nauctis-commander';
      commander: [number, string][];
      main: [number, string][];
      sideboard: [number, string][];
    }
  | {
      id: string;
      name: string;
      format: 'commander';
      kind: 'upgraded-precon';
      set: string;
      year: string;
      box: string;
      commanderName: string;
      role: 'Face' | 'Sub';
      commander: [number, string][];
      main: [number, string][];
      sideboard: [number, string][];
    };

const entries = (rows: readonly [number, string][]): DeckEntry[] => rows.map(([count, name]) => ({ count, name }));

export function curatedDeck(row: CuratedRow): GameDeck {
  const deck = {
    ...(row.commander.length ? { commander: entries(row.commander) } : {}),
    main: entries(row.main),
    sideboard: entries(row.sideboard),
  };
  if (row.kind === 'upgraded-precon') {
    return {
      id: row.id,
      name: row.name,
      format: row.format,
      builtIn: true,
      upgradedPrecon: {
        set: row.set,
        year: row.year,
        box: row.box,
        commander: row.commanderName,
        role: row.role,
      },
      deck,
    };
  }
  return {
    id: row.id,
    name: row.name,
    format: row.format,
    builtIn: true,
    nauctis: row.kind === 'nauctis-standard' ? 'standard' : 'commander',
    deck,
  };
}

let loaded: Promise<GameDeck[]> | undefined;

export function curatedDecks(): Promise<GameDeck[]> {
  loaded ??= import('./curatedDecks.generated.json').then(
    (m) => (m.default.decks as unknown as CuratedRow[]).map(curatedDeck),
    (e: unknown) => {
      loaded = undefined;
      throw e;
    },
  );
  return loaded;
}
