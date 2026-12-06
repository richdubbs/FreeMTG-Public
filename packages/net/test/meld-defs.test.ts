/** CR 712.4, 701.42a: a deck prepared for an online game carries the definition of the permanent its meld cards meld into, so the meld happens in the game. */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '@openmtg/engine';
import { getCard } from '../../engine/test/fixtures';
import { prepareDeck, type CardSource } from '../src/game/deck';

const index: CardSource = {
  async resolveNames(names: string[]) {
    return { resolved: names.map((name) => { try { return { name, card: getCard(name) as OracleCard }; } catch { return { name, card: null }; } }) } as never;
  },
};

describe('a meld pair brings its meld result into the game', () => {
  it('Graf Rats and Midnight Scavengers: Chittering Host is among the deck definitions, not in the deck', async () => {
    const r = await prepareDeck({ main: [{ name: 'Graf Rats', count: 4 }, { name: 'Midnight Scavengers', count: 4 }, { name: 'Swamp', count: 52 }], sideboard: [] }, { cards: index, format: 'casual' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const host = r.deck.defs.find((d) => d.name === 'Chittering Host');
    expect(host?.meld?.isResult).toBe(true);
    expect(r.deck.main).not.toContain('Chittering Host');
  });
  it('negative: a deck without meld cards gets no extra definition', async () => {
    const r = await prepareDeck({ main: [{ name: 'Swamp', count: 60 }], sideboard: [] }, { cards: index, format: 'casual' });
    expect(r.ok && r.deck.defs.map((d) => d.name)).toEqual(['Swamp']);
  });
});
