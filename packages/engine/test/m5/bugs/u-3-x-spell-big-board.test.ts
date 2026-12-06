/** U-3 (performance): asking for X of a spell on a big battlefield does not cost (permanents) x (values of X tried). */
import { describe, expect, it } from 'vitest';
import { act, find, scenario } from '../../m3/scenario';

describe('U-3: Fireball with 460 permanents', () => {
  it('the cast reaches the X prompt in well under the time of one probe per value of X', { timeout: 120_000 }, () => {
    const s = scenario(['Fireball', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Fireball'], battlefield: Array(60).fill('Mountain') as string[] }, p2: { battlefield: Array(400).fill('Grizzly Bears') as string[] } });
    act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') }); // warm the caches
    const t0 = Date.now();
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    const ms = Date.now() - t0;
    expect(t.pending?.kind).toBe('chooseNumber');
    expect(ms).toBeLessThan(1500);
  });
});
