/**
 * Conspiracy cards in a deck (CR 313.2, 905.2; from memory, unverified): a local game in the browser starts them in the command zone, never in the library.
 */
import { createGame, type CardDef } from '@openmtg/engine';
import type { DeckList } from '@openmtg/server/api';
import { describe, expect, it } from 'vitest';
import { DEFAULT_START, buildGameConfig } from '../../src/game/config';
import { compiledDefs } from '../../../engine/test/fixtures';

const DEFS: Record<string, CardDef> = Object.fromEntries(compiledDefs(['Forest', 'Power Play', 'Hold the Perimeter']).map((d) => [d.name, d]));
const STOPS = { ownTurn: [], opponentTurn: [], fullControl: false };
const withConspiracies: DeckList = { main: [{ name: 'Power Play', count: 1 }, { name: 'Forest', count: 38 }, { name: 'Hold the Perimeter', count: 1 }], sideboard: [] };
const plain: DeckList = { main: [{ name: 'Forest', count: 40 }], sideboard: [] };

describe('a local game puts the deck\'s Conspiracy cards in the command zone', () => {
  it('the config lists them as conspiracies, not in the deck', () => {
    const config = buildGameConfig({ players: [{ name: 'Ann', deck: plain }, { name: 'Ben', deck: withConspiracies }], defs: DEFS, seed: 's', start: DEFAULT_START, stops: STOPS });
    expect(config.players[1]!.conspiracies).toEqual(['Power Play', 'Hold the Perimeter']);
    expect(config.players[1]!.deck).toEqual(Array(38).fill('Forest'));
    expect(config.players[0]!.conspiracies).toBeUndefined();
    const s = createGame({ ...config, options: { ...config.options, skipMulligans: true } });
    expect(s.zones.command.map((id) => s.objects[id]!.defId).sort()).toEqual(['Hold the Perimeter', 'Power Play']);
    expect(s.turn.startingPlayer).toBe('p2'); // Power Play: its owner takes the first turn
  });
});
