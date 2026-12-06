/** Shared helpers for the game-level tests: the engine's offline card fixtures as a card database, decks, waiting. */
import { readFileSync } from 'node:fs';
import { CardDatabase } from '@openmtg/cards';
import type { OracleCard } from '@openmtg/engine';
import type { DeckSubmission } from '../src/protocol/messages';

let db: CardDatabase | undefined;

/**
 * A made-up instant for the by-hand tests: {R}{R}, no target, and words no card template reads, so it always resolves by hand (a `manualResolve`
 * decision for its controller), whatever real cards the templates learn to play.
 */
export const BY_HAND = 'Unwritten Ruling';
const BY_HAND_CARD = {
  oracle_id: '00000000-0000-4000-8000-0000000b7a1d', name: BY_HAND, layout: 'normal', mana_cost: '{R}{R}', cmc: 2, type_line: 'Instant',
  oracle_text: 'The players agree on something this card does, then carry it out.', colors: ['R'], color_identity: ['R'], keywords: [],
} as unknown as OracleCard;

/** The engine's test fixture cards (Oracle fields of a named list of cards; no network), and `BY_HAND`. */
export function fixtureDb(): CardDatabase {
  if (!db) {
    const file = new URL('../../engine/test/fixtures/cards.json', import.meta.url);
    const data = JSON.parse(readFileSync(file, 'utf8')) as { cards: OracleCard[]; tokens?: OracleCard[] };
    db = CardDatabase.fromCards([...data.cards, BY_HAND_CARD], { tokens: data.tokens ?? [] });
  }
  return db;
}

export function deck(main: Record<string, number>, sideboard: Record<string, number> = {}): DeckSubmission {
  const list = (r: Record<string, number>) => Object.entries(r).map(([name, count]) => ({ name, count }));
  return { main: list(main), sideboard: list(sideboard) };
}

export async function until(cond: () => boolean, ms = 5000, what = 'condition'): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** Link timings for tests on 127.0.0.1. */
export const FAST_LINK = { tickMs: 5, rtoInitial: 60, rtoMin: 20, rtoMax: 500, pingInterval: 100, idleTimeout: 3000 };
