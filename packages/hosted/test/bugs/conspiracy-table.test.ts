/**
 * A hosted table puts a deck's Conspiracy cards in the command zone (CR 313.2, 905.2; from memory, unverified), as net's host does; the deck's fingerprint
 * still counts them with the main deck they were listed in.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '@openmtg/engine';
import type { PreparedDeck } from '@openmtg/net/server-kit';
import { tableConfig } from '../../src/table';
import { preparedDeckHash } from '../../src/ledger/fingerprint';
import { compiledDefs } from '../../../engine/test/fixtures';

const defs = compiledDefs(['Forest', 'Power Play', 'Hold the Perimeter']);
const withConspiracies: PreparedDeck = { main: Array(38).fill('Forest') as string[], sideboard: [], commanders: [], conspiracies: ['Power Play', 'Hold the Perimeter'], defs, warnings: [] };
const plain: PreparedDeck = { main: Array(40).fill('Forest') as string[], sideboard: [], commanders: [], defs, warnings: [] };
const SECRET = 'a'.repeat(64);

describe('a hosted table with conspiracies', () => {
  it('they start in their owner\'s command zone', () => {
    const { config } = tableConfig('casual', [{ seat: 1, name: 'A', deck: plain }, { seat: 2, name: 'B', deck: withConspiracies }] as never, 's', { gameOptions: { skipMulligans: true } });
    const p = config.players.find((x) => x.name === 'B')!;
    expect(p.conspiracies).toEqual(['Power Play', 'Hold the Perimeter']);
    const s = createGame(config);
    expect(s.zones.command.map((id) => s.objects[id]!.defId).sort()).toEqual(['Hold the Perimeter', 'Power Play']);
  });

  it('the fingerprint is the one of the same list with the conspiracies in the main deck', () => {
    const before = { ...withConspiracies, main: [...withConspiracies.main, 'Power Play', 'Hold the Perimeter'] };
    delete (before as { conspiracies?: string[] }).conspiracies;
    expect(preparedDeckHash(SECRET, withConspiracies)).toBe(preparedDeckHash(SECRET, before));
  });
});
