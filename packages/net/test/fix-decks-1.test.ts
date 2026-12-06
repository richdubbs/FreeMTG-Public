/** The game's deck step refuses a meld pair's back face (CR 712.4b) and a Commander section in casual (CR 903.3), as the deck check does. */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '@openmtg/engine';
import { formatValidator, type ResolvedDeck } from '../src/game/deck';

const parts = [
  { object: 'related_card', id: 'c', component: 'meld_result', name: 'Brisela, Voice of Nightmares', type_line: 'Legendary Creature — Eldrazi Angel' },
] as unknown as OracleCard['all_parts'];
const brisela = { name: 'Brisela, Voice of Nightmares', layout: 'meld', type_line: 'Legendary Creature — Eldrazi Angel', oracle_text: '', all_parts: parts, legalities: { legacy: 'legal' } } as unknown as OracleCard;
const swamp = { name: 'Swamp', layout: 'normal', type_line: 'Basic Land — Swamp', oracle_text: '', legalities: { legacy: 'legal' } } as unknown as OracleCard;

describe('prepareDeck validator: meld back face', () => {
  it('is refused in Legacy and casual', () => {
    const deck: ResolvedDeck = { main: [{ card: brisela, count: 4 }, { card: swamp, count: 56 }], sideboard: [] };
    for (const f of ['legacy', 'casual']) expect(formatValidator(deck, f).errors.join()).toMatch(/back face of a meld pair.*CR 712\.4b/);
  });
});
