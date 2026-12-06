/**
 * The Ring-bearer (CR 701.54a) is named in the labels of a choice: "The Ring tempts you: choose a creature you control as your Ring-bearer" and a sacrifice
 * cost show which creature is the Ring-bearer now, for its controller and for the other player.
 */
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { distinctLabels, objectLabel } from '../../src/prompts/names';
import { find, scenario } from '../../../engine/test/m3/scenario';

describe('the Ring-bearer in choice labels (10-30)', () => {
  it('says "Ring-bearer" on the chosen creature only', () => {
    const s = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Grizzly Bears', 'Hill Giant'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    s.designations.ring = { p1: { tempted: 1, bearer: bears } };
    expect(distinctLabels(viewFor(s, 'p1'), [bears, giant])).toEqual({ [bears]: 'Grizzly Bears (Ring-bearer)', [giant]: 'Hill Giant' });
    expect(objectLabel(viewFor(s, 'p2'), bears)).toBe("Grizzly Bears (Alice's, Ring-bearer)");
  });
});
