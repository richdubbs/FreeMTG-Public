import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { find, scenario } from '../../engine/test/m3/scenario';
import { makeCtx } from '../src/context';

describe('the computer judges public characteristics as the engine works them out from the whole game (CR 109.3, 613)', () => {
  it('Living Conundrum with a full library is a 2/5 without flying to the opponent', () => {
    const s = scenario(['Living Conundrum', 'Island'], { p1: { battlefield: ['Living Conundrum'], library: Array(20).fill('Island') } } as never);
    const lc = find(s, 'Living Conundrum', 'battlefield');
    const v = viewFor(s, 'p2');
    const c = makeCtx(v, { ...v.pending!, player: 'p2' } as never, 'w7').chars(lc)!;
    expect([c.power, c.toughness]).toEqual(['2', '5']);
    expect(c.keywords.map((k) => k.keyword)).not.toContain('flying');
  }, 30000);
  it('Alrund with two cards in hand is a 3/3 to the opponent', () => {
    const name = 'Alrund, God of the Cosmos // Hakka, Whispering Raven';
    const s = scenario([name, 'Skull Raid', 'Island'], { p1: { hand: ['Skull Raid', 'Island'], battlefield: [name] } });
    const v = viewFor(s, 'p2');
    const c = makeCtx(v, { ...v.pending!, player: 'p2' } as never, 'w7').chars(find(s, name, 'battlefield'))!;
    expect([c.power, c.toughness]).toEqual(['3', '3']);
  }, 30000);
});
