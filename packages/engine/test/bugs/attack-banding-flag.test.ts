/** CR 702.22c: the declare-attackers question says which creatures can make an attacking band, so a screen can offer bands only then. */
import { describe, expect, it } from 'vitest';
import { find, scenario } from '../m3/scenario';
import { toDeclareAttackers } from '../m4/helpers';

describe('declare attackers: `banding` on the candidates', () => {
  it('Benalish Infantry is marked, Grizzly Bears is not', () => {
    const s = toDeclareAttackers(scenario(['Benalish Infantry', 'Grizzly Bears'], { p1: { battlefield: ['Benalish Infantry', 'Grizzly Bears'] } }));
    const d = s.pending;
    if (d?.kind !== 'declareAttackers') throw new Error('no declare attackers question');
    const infantry = find(s, 'Benalish Infantry', 'battlefield');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(d.candidates.find((c) => c.id === infantry)?.banding).toBe(true);
    expect(d.candidates.find((c) => c.id === bears)?.banding).toBeUndefined();
  });
});
