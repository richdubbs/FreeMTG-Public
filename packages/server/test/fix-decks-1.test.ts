/**
 * The deck check and the commander offer refuse a meld pair's back face (CR 712.4b), as the import does; a Commander section in casual is refused
 * (CR 903.3); a URL in a decklist comment line is no deck link (a Magic Workstation .dec file).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cardStore, closeCardStores, type CardStore } from '../src/cache';
import { extractDeckLinks } from '../src/deck-sites';
import { commanderChoicesWith, validateWith } from '../src/validate';
import { f1Adapter } from '../src/formats-adapter';
import { resolveDeck } from '../src/resolve';
import { makeFixtureCache, MELD_RESULT, req, type FixtureCache } from './fixture-cache';

vi.setConfig({ testTimeout: 60_000 });

let fx: FixtureCache;
let store: CardStore;

beforeAll(async () => {
  fx = makeFixtureCache();
  const opened = await cardStore(fx.ctx);
  if (!opened.ok) throw new Error(opened.error);
  store = opened.store;
});

afterAll(async () => {
  await closeCardStores();
  fx.cleanup();
});

const check = (deck: Parameters<typeof validateWith>[1]['deck'], format: string) => {
  const r = validateWith(store, { deck, format }, f1Adapter());
  if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  return r.body as { status: string; problems: { message: string }[] };
};

describe('meld back face (CR 712.4b)', () => {
  it('the deck check calls it illegal in the deck and as the commander', () => {
    const r = check({ main: [{ name: MELD_RESULT, count: 1 }, { name: 'Plains', count: 59 }], sideboard: [] }, 'legacy');
    expect(r.status).toBe('illegal');
    expect(r.problems.map((p) => p.message).join()).toMatch(/back face of a meld pair/);
    const c = check({ main: [{ name: 'Plains', count: 99 }], sideboard: [], commander: [{ name: MELD_RESULT, count: 1 }] }, 'commander');
    expect(c.status).toBe('illegal');
  });

  it('is not offered as a commander', () => {
    for (const format of ['commander', 'brawl', 'duel']) expect(commanderChoicesWith(store, { format, commander: [], names: [MELD_RESULT] }).choices[MELD_RESULT]).toBe(false);
  });
});

describe('casual with a Commander section (CR 903.3)', () => {
  it('is illegal, as the game refuses it', () => {
    for (const format of ['casual', 'freeform']) {
      expect(check({ main: [{ name: 'Plains', count: 99 }], sideboard: [], commander: [{ name: 'Akroma, Vision of Ixidor', count: 1 }] }, format).status).toBe('illegal');
    }
  });
});

describe('deck links in comment lines', () => {
  it('a URL in a // comment line is not a deck link; a URL on a plain line still is', () => {
    const dec = '// Deck file for Magic Workstation (http://www.magicworkstation.com)\n// NAME : Burn\n        4 [M10] Lightning Bolt\n';
    expect(extractDeckLinks(dec)).toMatchObject({ links: [], ignored: [], text: dec });
    expect(extractDeckLinks('https://www.moxfield.com/decks/abc').links).toHaveLength(1);
  });

  it('a Magic Workstation .dec file resolves to its cards, with no link', async () => {
    const dec = '// Deck file for Magic Workstation (http://www.magicworkstation.com)\n// NAME : Burn\n        4 [M10] Lightning Bolt\n        20 [M10] Mountain\nSB:  2 [M10] Duress\n';
    const r = await resolveDeck(req({ body: { text: dec } }), fx.ctx);
    if (r.status !== 200) throw new Error(JSON.stringify(r.body));
    expect(r.body.links ?? []).toEqual([]);
    expect(r.body.unknown ?? []).toEqual([]);
    expect(r.body.cards.map((c) => [c.section, c.count, c.name])).toEqual([['main', 4, 'Lightning Bolt'], ['main', 20, 'Mountain'], ['sideboard', 2, 'Duress']]);
  });
});
