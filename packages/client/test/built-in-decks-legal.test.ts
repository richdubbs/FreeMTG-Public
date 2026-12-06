/**
 * The ready-made decks a player can pick for themselves or for a computer seat (game/practiceDecks.ts and game/curatedDecks.generated.json) are legal in
 * the format they are offered for, checked by the server's deck check against the local card index (Scryfall legalities, CR 100.2a deck size and copies,
 * CR 903.4-903.5 color identity and singleton), and have a sensible number of lands.
 *
 * The one known exception: the Star Trek decks (set TRC) are built from Star Trek cards, which Scryfall lists as legal in no format. Their only allowed
 * problems are those cards ("not legal"); the New game screen offers them with "Play anyway".
 *
 * The printed Commander precons are offered as printed, so a card banned since (or one Scryfall lists as not legal) is allowed: the New game screen offers
 * them with "Play anyway". Every other rule must hold, or the screen could not start a game with them at all.
 *
 * Needs the local card index (.cache/scryfall); skipped without it.
 */
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CardDatabase, type IndexedCard } from '@openmtg/cards';
import { storeFromDatabase, type CardStore } from '../../server/src/cache';
import { f1Adapter } from '../../server/src/formats-adapter';
import { validateWith } from '../../server/src/validate';
import { curatedDeck, type CuratedRow } from '../src/game/curatedDecks';
import curated from '../src/game/curatedDecks.generated.json';
import { PRACTICE_DECKS } from '../src/game/practiceDecks';
import { preconDeck, type PreconRow } from '../src/game/precons';
import precons from '../src/game/precons.generated.json';
import type { GameDeck } from '../src/game/services';

const CACHE = '.cache/scryfall';
const HAS_INDEX = existsSync(`${CACHE}/cards.jsonl`);

const DECKS: GameDeck[] = [...PRACTICE_DECKS, ...(curated.decks as unknown as CuratedRow[]).map(curatedDeck)];
const PRECONS: GameDeck[] = (precons.decks as unknown as PreconRow[]).map(preconDeck);

/** Lands in a deck of each format: [fewest, most]. */
const LANDS: Record<string, [number, number]> = { casual: [20, 26], standard: [20, 26], commander: [30, 40] };

let db: CardDatabase;
let store: CardStore;

beforeAll(async () => {
  if (!HAS_INDEX) return;
  db = await CardDatabase.open({ cacheDir: CACHE });
  store = storeFromDatabase(db, '.cache/compiled');
}, 120_000);

afterAll(() => {
  store?.automation.stop();
});

const isStarTrek = (d: GameDeck): boolean => d.upgradedPrecon?.set === 'TRC';

/** Legal in no format at all (Scryfall), like the Star Trek cards. */
const legalNowhere = (name: string): boolean => {
  const c = store.db.lookup(name) as (IndexedCard & { legalities?: Record<string, string> }) | undefined;
  return c?.legalities !== undefined && !Object.values(c.legalities).includes('legal');
};

describe.skipIf(!HAS_INDEX)('the ready-made decks', () => {
  it('cover the practice decks, the built-in Commander decks and the curated decks', () => {
    expect(DECKS.length).toBe(81);
    expect(new Set(DECKS.map((d) => d.id)).size).toBe(DECKS.length);
  });

  it.each(DECKS.map((d) => [d.id, d] as const))('%s is legal in its format', (_id, d) => {
    const format = d.format ?? 'casual';
    const r = validateWith(store, { deck: d.deck, format }, f1Adapter());
    expect(r.status).toBe(200);
    const body = r.body as { problems: { severity: string; kind: string; card?: string; message: string }[] };
    const errors = body.problems.filter((p) => p.severity !== 'note');
    const allowed = errors.filter((p) => isStarTrek(d) && p.kind === 'notLegal' && p.card !== undefined && legalNowhere(p.card));
    expect(errors.filter((p) => !allowed.includes(p)).map((p) => p.message)).toEqual([]);
  });

  it.each(DECKS.map((d) => [d.id, d] as const))('%s has a sensible land count', (_id, d) => {
    const [min, max] = LANDS[d.format ?? 'casual']!;
    let lands = 0;
    for (const e of [...(d.deck.commander ?? []), ...d.deck.main]) {
      const c = store.db.lookup(e.name) as (IndexedCard & { type_line?: string; card_faces?: { type_line?: string }[] }) | undefined;
      expect(c, e.name).toBeDefined();
      const front = (c!.type_line ?? c!.card_faces?.[0]?.type_line ?? '').split('//')[0]!;
      if (/\bLand\b/.test(front)) lands += e.count;
    }
    expect(lands).toBeGreaterThanOrEqual(min);
    expect(lands).toBeLessThanOrEqual(max);
  });
});

describe.skipIf(!HAS_INDEX)('the printed Commander precons', () => {
  it.each(PRECONS.map((d) => [d.id, d] as const))('%s breaks no Commander rule but the card pool', (_id, d) => {
    const r = validateWith(store, { deck: d.deck, format: 'commander' }, f1Adapter());
    expect(r.status).toBe(200);
    const body = r.body as { problems: { severity: string; kind: string; message: string }[] };
    const errors = body.problems.filter((p) => p.severity !== 'note' && p.kind !== 'banned' && p.kind !== 'notLegal');
    expect(errors.map((p) => p.message)).toEqual([]);
  });
});
