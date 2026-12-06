/** A name search that finds nothing offers close card names, and a two-part name typed with one slash ("fire/ice") finds the split card. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SearchResponse } from '../src/api';
import { closeCardStores } from '../src/cache';
import { searchCards } from '../src/search';
import { makeFixtureCache, req, type FixtureCache } from './fixture-cache';

vi.setConfig({ testTimeout: 60_000 });

let fx: FixtureCache;
beforeAll(() => {
  fx = makeFixtureCache();
});
afterAll(async () => {
  await closeCardStores();
  fx.cleanup();
});

async function search(query: Record<string, string>): Promise<SearchResponse> {
  const r = await searchCards(req({ query }), fx.ctx);
  if (r.status !== 200) throw new Error(`search ${JSON.stringify(query)} -> ${r.status} ${r.body.error}`);
  return r.body;
}

describe('search suggestions', () => {
  it('a misspelt name finds nothing and suggests the card', async () => {
    const r = await search({ q: 'Lightnig Bolt' });
    expect(r.total).toBe(0);
    expect(r.suggestions).toContain('Lightning Bolt');
    expect((await search({ name: 'lightnign bolt' })).suggestions).toContain('Lightning Bolt');
  });

  it('no suggestions when cards were found or nothing close exists', async () => {
    expect((await search({ q: 'lightning bolt' })).suggestions).toBeUndefined();
    expect((await search({ q: 'xyzzyqwv' })).suggestions).toBeUndefined();
  });

  it('a split card typed with one slash between its halves', async () => {
    expect((await search({ q: 'fire/ice' })).cards.map((c) => c.name)).toEqual(['Fire // Ice']);
    expect((await search({ name: 'Fire/Ice' })).cards.map((c) => c.name)).toEqual(['Fire // Ice']);
  });
});
