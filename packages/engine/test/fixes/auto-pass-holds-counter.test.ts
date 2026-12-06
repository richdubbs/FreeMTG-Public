import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { scenario } from '../m3/scenario';
import { act, answer } from '../cloud/r5-cost/support';

describe('CR 117.3c, 117.4: with Full control off, a player holding a castable counterspell is asked at the other player\'s spell', () => {
  it('Alice casts Lightning Bolt at Bob; Bob (Counterspell, two Islands, default stops) gets the decision', () => {
    let s = scenario(['Mountain', 'Island', 'Lightning Bolt', 'Counterspell'], { stops: { fullControl: false }, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Counterspell'], battlefield: ['Island', 'Island'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.label.includes('Lightning Bolt'))!.action);
    for (let i = 0; i < 4 && s.pending?.kind !== 'priority'; i++) {
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    }
    // Alice passes right after her own cast (Arena-style); Bob holds a castable Counterspell, so the game waits for him
    expect(s.zones.stack).toHaveLength(1);
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    expect(legalActions(s, 'p2').some((a) => a.kind === 'cast' && a.label.includes('Counterspell'))).toBe(true);
  });
});
