/** A one-off lookup whose Oracle id is already in the index under another name is a name of that card, not a card of its own. */
import { describe, expect, it } from 'vitest';
import { mergeLookups } from '../src/database';
import { LookupCache } from '../src/lookup-cache';
import { NameIndex } from '../src/name-index';
import { card } from './helpers';

describe('one-off lookups merged into the index', () => {
  it('an alternate name of an indexed card ("Coastal Ren Faire") resolves to that card and is not listed as a card of its own', () => {
    const real = card('Anthropological Mission', { oracle_id: 'o-mission', type_line: 'Enchantment' } as never);
    const alt = card('"Coastal Ren Faire"', { oracle_id: 'o-mission', type_line: 'Enchantment', oracle_text: 'Put a quest counter on CARDNAME.' } as never);
    const other = card('Brand New Card', { oracle_id: 'o-new' } as never);
    const index = new NameIndex();
    index.add(real);
    const lookups = new LookupCache();
    lookups.set('"Coastal Ren Faire"', { fetched_at: '2026-10-24T09:01:57.000Z', card: alt });
    lookups.set('Brand New Card', { fetched_at: '2026-10-24T09:01:57.000Z', card: other });
    mergeLookups(index, lookups);
    const names = [...index.cards()].map((c) => c.name);
    expect(names).toEqual(['Anthropological Mission', 'Brand New Card']);
    const r = index.resolve('"Coastal Ren Faire"');
    expect(JSON.stringify(r)).toContain('Anthropological Mission');
    expect(JSON.stringify(r)).not.toContain('CARDNAME');
  });

  it('a card looked up while the app runs is checked the same way, and two lookups of one card under two names add one card', () => {
    const index = new NameIndex();
    const first = card('One-Off Card', { oracle_id: 'o-x' } as never);
    const alt = card('"One-Off Alternate"', { oracle_id: 'o-x' } as never);
    expect(index.addLookup(first)).toBe(first);
    expect(index.addLookup(alt)).toBe(first);
    expect([...index.cards()].map((c) => c.name)).toEqual(['One-Off Card']);
    const rev = card('Reversible Back', { oracle_id: 'o-x', layout: 'reversible_card' } as never);
    expect(index.addLookup(rev)).toBe(rev); // a reversible card's Oracle id is its first face's: added as it is
  });
});
