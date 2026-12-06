import { getChars, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { charsOf } from '../../src/board/model';
import { find, scenario } from '../../../engine/test/m3/scenario';

describe('the board shows the power, toughness and keywords the engine works out from the whole game (CR 109.3, 613)', () => {
  it('Alrund with two cards in hand is 3/3 on both boards', () => {
    const name = 'Alrund, God of the Cosmos // Hakka, Whispering Raven';
    const s = scenario([name, 'Skull Raid', 'Island'], { p1: { hand: ['Skull Raid', 'Island'], battlefield: [name] } });
    const al = find(s, name, 'battlefield');
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      const c = charsOf(v, v.objects[al]!)!;
      expect([c.power, c.toughness]).toEqual(['3', '3']);
    }
  }, 30000);
  it('Living Conundrum with a full library is a 2/5 without flying on both boards', () => {
    const s = scenario(['Living Conundrum', 'Island'], { p1: { battlefield: ['Living Conundrum'], library: Array(20).fill('Island') } } as never);
    const lc = find(s, 'Living Conundrum', 'battlefield');
    expect(getChars(s, lc).power).toBe('2');
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      const c = charsOf(v, v.objects[lc]!)!;
      expect([c.power, c.toughness]).toEqual(['2', '5']);
      expect(c.keywords.map((k) => k.keyword)).not.toContain('flying');
    }
  }, 30000);
});
