/**
 * Yixlid Jailer ("Cards in graveyards lose all abilities") and a flashback granted afterwards (Snapcaster Mage): the later grant is kept (CR 613.7, layer 6
 * by timestamp; Yixlid Jailer ruling), so the card can be cast with that flashback; its own lost permissions stay gone.
 */
import { describe, expect, it } from 'vitest';
import { act, answer, find, legal, pass, scenario } from '../m3/scenario';
import { cast, resolveAll } from '../m5/cr-examples/helpers';

describe('Yixlid Jailer and a flashback granted later', () => {
  it('Snapcaster Mage gives Lightning Bolt flashback under the Jailer', () => {
    let s = scenario(['Yixlid Jailer', 'Snapcaster Mage', 'Lightning Bolt', 'Island', 'Mountain'], {
      p1: { hand: ['Snapcaster Mage'], graveyard: ['Lightning Bolt'], battlefield: ['Yixlid Jailer', 'Island', 'Island', 'Mountain', 'Mountain'] },
    });
    s = cast(s, 'Snapcaster Mage'); s = pass(s); s = pass(s);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Lightning Bolt', 'graveyard') }] });
    s = resolveAll(s);
    const fb = legal(s, 'p1').find((a) => /flashback/.test(a.label));
    expect(fb).toBeDefined();
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'graveyard'), method: 'flashback' });
    expect(t.zones.stack.length + (t.pending?.kind === 'chooseTargets' ? 1 : 0)).toBeGreaterThan(0);
  }, 30000);

  it('a card\'s own flashback is still lost under the Jailer', () => {
    const s = scenario(['Yixlid Jailer', 'Think Twice', 'Island'], { p1: { graveyard: ['Think Twice'], battlefield: ['Yixlid Jailer', 'Island', 'Island', 'Island'] } });
    expect(legal(s, 'p1').some((a) => /flashback/.test(a.label))).toBe(false);
  }, 30000);
});
