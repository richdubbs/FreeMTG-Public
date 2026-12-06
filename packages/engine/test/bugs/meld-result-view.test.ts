/**
 * CR 712.4, 701.42a: the back of a meld card (Bruna, the Fading Light; Gisela, the Broken Blade) is half of the card the two meld into (Brisela, Voice of
 * Nightmares). A view that shows a meld card carries the melded card's definition, so the board can show it; a meld card in another player's hand does not
 * (CR 400.2).
 */
import { describe, expect, it } from 'vitest';
import { viewFor } from '../../src/index';
import { scenario } from '../m3/scenario';

const BRUNA = 'Bruna, the Fading Light';
const GISELA = 'Gisela, the Broken Blade';
const BRISELA = 'Brisela, Voice of Nightmares';

describe('a meld card shows the card it melds into', () => {
  it('both players see Brisela with Bruna on the battlefield; only its owner with Gisela in hand', () => {
    const s = scenario([BRUNA, GISELA, BRISELA], { p1: { battlefield: [BRUNA], hand: [GISELA] } });
    expect(Object.keys(viewFor(s, 'p1').defs)).toContain(BRISELA);
    expect(Object.keys(viewFor(s, 'p2').defs)).toContain(BRISELA);
  });
  it('a meld card in a hidden zone gives nothing away', () => {
    const s = scenario([BRUNA, GISELA, BRISELA], { p1: { hand: [GISELA] } });
    expect(Object.keys(viewFor(s, 'p1').defs)).toContain(BRISELA);
    const theirs = viewFor(s, 'p2');
    expect(Object.keys(theirs.defs)).not.toContain(BRISELA);
    expect(Object.keys(theirs.defs)).not.toContain(GISELA);
  });
});
