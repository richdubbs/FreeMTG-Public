/** The MTGO export of a deck whose companion is also listed in the sideboard (an Arena import) writes the companion once (CR 702.139a, 100.4a). */
import { describe, expect, it } from 'vitest';
import { exportDeck } from '../src/decks/textio';
import { deckFixture } from './decks-fixtures';

describe('MTGO export: companion already in the sideboard', () => {
  it('writes it once; a companion missing from the sideboard is still added', () => {
    const jegantha = { name: 'Jegantha, the Wellspring', count: 1, oracleId: 'oid-jegantha' };
    const deck = deckFixture({
      main: [{ name: 'Lightning Bolt', count: 4, oracleId: 'oid-lightning-bolt' }, { name: 'Mountain', count: 56, oracleId: 'oid-mountain' }],
      companion: [jegantha],
      sideboard: [jegantha, { name: 'Duress', count: 4, oracleId: 'oid-duress' }],
    });
    const text = exportDeck(deck, 'mtgo');
    expect(text.match(/Jegantha/g)).toHaveLength(1);
    expect(text).toBe('4 Lightning Bolt\n56 Mountain\n\n1 Jegantha, the Wellspring\n4 Duress\n');
    expect(exportDeck({ ...deck, sideboard: deck.sideboard.slice(1) }, 'mtgo')).toBe('4 Lightning Bolt\n56 Mountain\n\n1 Jegantha, the Wellspring\n4 Duress\n');
  });
});
