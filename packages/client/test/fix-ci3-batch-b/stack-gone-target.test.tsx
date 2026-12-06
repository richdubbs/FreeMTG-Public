/**
 * CR 400.7, 608.2b: a spell's target that has left the battlefield is a new object the spell won't affect; the stack panel names it with whose it was and that it is
 * no longer there, so it can't be mistaken for another permanent of the same name.
 */
import { viewFor } from '@openmtg/engine';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board/GameBoard';
import { castAuto, find, findAll, pass, scenario } from '../../../engine/test/m3/scenario';
import { inStack } from '../board/stack-zoom';

describe('the stack panel: a target that has left', () => {
  it("Alice's first Lightning Bolt on Bob's Grizzly Bears, after a second Bolt killed it, says it is no longer on the battlefield", () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears', 'Mountain'], {
      p1: { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain', 'Grizzly Bears'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    const at = [{ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id: bears }] }];
    s = castAuto(s, 'Lightning Bolt', { answers: at });
    s = castAuto(s, 'Lightning Bolt', { answers: at });
    s = pass(pass(s)); // the second Bolt resolves: Bob's Grizzly Bears dies
    expect(s.zones.stack).toHaveLength(1);
    expect(findAll(s, 'Grizzly Bears', 'battlefield')).toHaveLength(1); // Alice's own Grizzly Bears is still there
    const chips = (viewer: 'p1' | 'p2'): (string | null)[] => {
      const { container, unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
      const out = inStack('.stack-targets .target-chip', container).map((c) => c.textContent);
      unmount();
      return out;
    };
    expect(chips('p1')).toEqual(["Grizzly Bears (Bob's, no longer on the battlefield)"]);
    expect(chips('p2')).toEqual(['Grizzly Bears (no longer on the battlefield)']);
  });
});
