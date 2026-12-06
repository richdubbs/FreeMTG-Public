/**
 * Conspiracy cards in a decklist (CR 313.2, 905.2; from memory, unverified): they begin the game in the command zone, never in the library or a hand.
 * prepareDeck takes them out of the main deck (`PreparedDeck.conspiracies`) and the online game's configuration puts them there (`PlayerConfig.conspiracies`).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '@openmtg/engine';
import { deckFromText, prepareDeck } from '../../src/game/deck';
import { tableConfigFor } from '../../src/game/host';
import { fixtureDb } from '../helpers';

const cards = fixtureDb();

describe('a Conspiracy card of a deck starts in the command zone', () => {
  it('prepareDeck takes it out of the main deck', async () => {
    const { deck } = deckFromText('1 Power Play\n1 Hold the Perimeter\n38 Forest');
    const r = await prepareDeck(deck, { cards, format: 'casual' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.deck.conspiracies).toEqual(['Power Play', 'Hold the Perimeter']);
    expect(r.deck.main).toEqual(Array(38).fill('Forest'));
  });

  it('the online game puts it in its owner\'s command zone (Power Play makes its owner the starting player)', async () => {
    const { deck } = deckFromText('1 Power Play\n1 Hold the Perimeter\n38 Forest');
    const r = await prepareDeck(deck, { cards, format: 'casual' });
    if (!r.ok) throw new Error(r.errors.join(' '));
    const plain = await prepareDeck(deckFromText('40 Forest').deck, { cards, format: 'casual' });
    if (!plain.ok) throw new Error(plain.errors.join(' '));
    const config = tableConfigFor({ format: 'casual', gameOptions: { skipMulligans: true } }, { seed: 'cp', players: [{ id: 'p1', name: 'A', deck: plain.deck }, { id: 'p2', name: 'B', deck: r.deck }] as never });
    expect(config.players[1]!.conspiracies).toEqual(['Power Play', 'Hold the Perimeter']);
    expect(config.players[0]!.conspiracies).toBeUndefined();
    const s = createGame(config);
    expect(s.zones.command.map((id) => s.objects[id]!.defId).sort()).toEqual(['Hold the Perimeter', 'Power Play']);
    expect(s.zones.command.every((id) => s.objects[id]!.owner === 'p2')).toBe(true);
    expect(s.turn.startingPlayer).toBe('p2');
  });

  it('a deck without one is prepared as before', async () => {
    const r = await prepareDeck(deckFromText('40 Forest').deck, { cards, format: 'casual' });
    expect(r.ok && r.deck.conspiracies).toBe(undefined);
  });
});

describe('a deck of Conspiracy cards only', () => {
  it('is refused: its library would be empty', async () => {
    const r = await prepareDeck(deckFromText('1 Power Play').deck, { cards, format: 'casual' });
    expect(r.ok).toBe(false);
  });
});
