/**
 * What the game screens need from the rest of the app, as one small adapter (tests pass their own):
 * - the saved decks (deck library, IndexedDB) plus the built-in practice decks and the Commander precons (precons.ts);
 * - deck checks for a format (`POST /api/decks/validate`, on top of the cards package's format rules);
 * - compiled card definitions (`POST /api/cards/defs`): game configs embed them, so the engine state is self-contained;
 * - a fresh seed for each game (the browser's crypto RNG; the engine itself never reads randomness, ARCHITECTURE.md principle 1);
 * - each deck's sleeve, the one of its colors (branding/sleeves.ts), from its cards' data (`GET /api/cards/:name`).
 *
 * `validateDeck` answers null when the server has no deck checker (501/503), and the New game screen then says the decks were not checked.
 */
import type { Color, GameConfig } from '@openmtg/engine';
import type { CardSummary, DeckList, DefsResponse, ValidateResponse } from '@openmtg/server/api';
import { ApiRequestError, apiPost } from '../api/http';
import { deckSleeve } from '../branding/sleeves';
import { LocalConnection } from '../connection/LocalConnection';
import { httpDecksApi, pageStore, type DecksApi } from '../decks/context';
import { deckColors } from '../decks/look';
import { withCheckedSections } from '../decks/ImportPanel';
import { emptyDeck, toDeckList, uniqueDeckName } from '../decks/model';
import type { DeckStore } from '../decks/store';
import { curatedDecks } from './curatedDecks';
import { PRACTICE_DECKS } from './practiceDecks';
import { preconDecks } from './precons';

/** A deck a player can pick for a game. */
export interface GameDeck {
  id: string;
  name: string;
  /** The format the deck was built for (a FORMATS id of config.ts, "casual" when unrestricted; "freeform" is read as casual); preselected for the game. */
  format?: string;
  deck: DeckList;
  /** What a built-in deck plays like, in one or two plain sentences (shown when it is chosen on New game). */
  about?: string;
  /** A built-in practice deck (not from the player's library). */
  builtIn?: boolean;
  /** A built-in Nauctis: The Sunken Realm deck ("standard" or "commander"), listed in its own picker category. */
  nauctis?: 'standard' | 'commander';
  /** A built-in Strong Bracket 3 upgraded Commander precon (Face or Sub-commander), listed in its own picker category by year. */
  upgradedPrecon?: { set: string; year: string; box: string; commander: string; role: 'Face' | 'Sub' };
  /** A preconstructed Commander deck as printed (precons.ts): built in too, listed in its own group with its commander(s). */
  precon?: { set: string; released: string; commanders: string; colors?: string };
}

export interface GameServices {
  listDecks(): Promise<GameDeck[]>;
  /** Construction problems of `deck` in `format`; null when no deck checker is available (the screen says so, nothing is assumed). */
  validateDeck(deck: DeckList, format: string): Promise<ValidateResponse | null>;
  /**
   * `signal` aborts the request when the player leaves the New game screen before it answers. `stubs`: names the player confirmed to play as blank stub
   * cards, resolved by hand (DefsRequest.stubs).
   */
  compileDefs(names: string[], opts?: { signal?: AbortSignal; stubs?: string[] }): Promise<DefsResponse>;
  newSeed(): string;
  /** The sleeve of the deck's colors, the player's card backs in the game; undefined: the classic back. Absent: everyone has the classic back. */
  deckSleeve?(deck: DeckList): Promise<string | undefined>;
  /** Save a copy of a built-in deck among the player's own decks (the Decks screen's library); resolves to the name it was saved under. */
  copyDeck?(deck: GameDeck): Promise<string>;
  /** The colors of a deck's spells (decks/look.ts deckColors), shown beside the chosen deck and on the name plate; absent: no colors are shown. */
  deckColors?(deck: DeckList): Promise<Color[]>;
  /** The card data of a deck's cards (for its curve, colors and land count under the deck); absent: no deck shape is shown. */
  deckCards?(deck: DeckList): Promise<ReadonlyMap<string, CardSummary>>;
}

/** The player's saved decks: the deck library's store (IndexedDB; the same store the Decks screens use), newest first as the library lists them. */
export async function savedDecks(store: DeckStore = pageStore(), api: Pick<DecksApi, 'validate'> = httpDecksApi): Promise<GameDeck[]> {
  // A deck saved from an MTGO list keeps its commander in the sideboard: it is played as the format check reads it (CR 903.3), the same answer the
  // deck screens give.
  const decks = await Promise.all((await store.list()).map((d) => withCheckedSections(api, d)));
  return decks.map((d) => ({ id: d.id, name: d.name, format: d.format, deck: toDeckList(d) }));
}

/** Save a built-in deck as one of the player's own decks (a new id; numbered when the name is taken), to change on the Decks screen. */
export async function copyToLibrary(deck: GameDeck, store: DeckStore = pageStore(), now: string = new Date().toISOString()): Promise<string> {
  const name = uniqueDeckName(deck.name, (await store.list()).map((d) => d.name));
  const copy = { ...emptyDeck(name, deck.format ?? 'casual', now), notes: deck.about ?? '' };
  const clone = (l: readonly { count: number; name: string }[] | undefined) => (l ?? []).map((e) => ({ ...e }));
  await store.put({ ...copy, main: clone(deck.deck.main), sideboard: clone(deck.deck.sideboard), commander: clone(deck.deck.commander), companion: clone(deck.deck.companion) }, null);
  return name;
}

/** Card data read for sleeves, kept for the page's life (a failed lookup is asked again next time). */
const sleeveCards = new Map<string, CardSummary>();

/** The card data of a deck's main deck and commander, looked up four at a time and kept for the page's life; a card that cannot be read is left out. */
export async function deckCardsOf(deck: DeckList, api: Pick<DecksApi, 'card'> = httpDecksApi): Promise<ReadonlyMap<string, CardSummary>> {
  const names = [...new Set([...deck.main, ...(deck.commander ?? [])].map((e) => e.name))];
  const queue = names.filter((n) => !sleeveCards.has(n));
  const worker = async () => {
    for (let n = queue.shift(); n !== undefined; n = queue.shift()) {
      try {
        sleeveCards.set(n, (await api.card(n)).card);
      } catch {
        // Left out: the deck's colors and shape are those of the cards that were read.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  return new Map(names.flatMap((n) => (sleeveCards.has(n) ? [[n, sleeveCards.get(n)!] as const] : [])));
}

/** The colors of a deck's spells (decks/look.ts deckColors), from its cards' data (deckCardsOf); a card that cannot be read adds no color. */
export async function deckColorsOf(deck: DeckList, api: Pick<DecksApi, 'card'> = httpDecksApi): Promise<Color[]> {
  return deckColors(deck, await deckCardsOf(deck, api));
}

/** The sleeve of a deck's colors (decks/look.ts deckColors), from its cards' data (deckCardsOf). */
export async function deckSleeveOf(deck: DeckList, api: Pick<DecksApi, 'card'> = httpDecksApi): Promise<string | undefined> {
  return deckSleeve(deckColors(deck, await deckCardsOf(deck, api)));
}

/** The ready-made decks (practice, curated and printed Commander precons); a list that cannot be loaded is left out and logged. */
export async function builtInDecks(): Promise<GameDeck[]> {
  let curated: GameDeck[] = [];
  try {
    curated = await curatedDecks();
  } catch (e) {
    console.error('[NewGame] could not load the curated decks', e);
  }
  let precons: GameDeck[] = [];
  try {
    precons = await preconDecks();
  } catch (e) {
    console.error('[NewGame] could not load the Commander precons', e);
  }
  return [...PRACTICE_DECKS, ...curated, ...precons];
}

/** A 128-bit random seed in hex. */
export function newSeed(): string {
  const words = new Uint32Array(4);
  globalThis.crypto.getRandomValues(words);
  return Array.from(words, (w) => w.toString(16).padStart(8, '0')).join('');
}

export const defaultServices: GameServices = {
  async listDecks() {
    let saved: GameDeck[] = [];
    try {
      saved = await savedDecks();
    } catch (e) {
      console.error('[NewGame] could not read the saved decks', e);
    }
    return [...saved, ...(await builtInDecks())];
  },
  async validateDeck(deck, format) {
    try {
      return await apiPost('POST /api/decks/validate', { deck, format });
    } catch (e) {
      // 501: a scaffold stub; 503: the server has no card data yet (server api.ts header).
      if (e instanceof ApiRequestError && (e.status === 501 || e.status === 503)) return null;
      throw e;
    }
  },
  compileDefs: (names, opts) =>
    apiPost('POST /api/cards/defs', { names, ...(opts?.stubs?.length ? { stubs: opts.stubs } : {}) }, opts?.signal ? { signal: opts.signal } : {}),
  newSeed,
  deckSleeve: (deck) => deckSleeveOf(deck),
  copyDeck: (deck) => copyToLibrary(deck),
  deckColors: (deck) => deckColorsOf(deck),
  deckCards: (deck) => deckCardsOf(deck),
};

/**
 * Rematch for a hot-seat game: the same players, decks, definitions and options with a fresh seed. The New game screen puts it on the game route, so
 * the game screen offers Rematch without knowing what kind of connection it has (an online rematch, milestone 9, brings its own).
 */
export function localRematch(config: GameConfig, seed: () => string): () => LocalConnection {
  return () => new LocalConnection({ ...config, seed: seed() });
}
