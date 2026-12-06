/**
 * CR 601.2c, 405.2: two spells of the same name and controller on the stack read apart in the stack panel's targets, as in the target question: each says
 * where it is on the stack ("2nd from the top"), so a player sees which Counterspell is on which Lightning Bolt.
 */
import { viewFor } from '@openmtg/engine';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board/GameBoard';
import { castAuto, pass, scenario } from '../../../engine/test/m3/scenario';
import { inStack } from '../board/stack-zoom';

describe('the stack panel: targets that are twin spells', () => {
  it('two Counterspells on two of Alice\'s Lightning Bolts each name their Bolt by its place', () => {
    let s = scenario(['Lightning Bolt', 'Counterspell', 'Mountain', 'Island'], {
      p1: { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain'] },
      p2: { hand: ['Counterspell', 'Counterspell'], battlefield: ['Island', 'Island', 'Island', 'Island'] },
    });
    const bolt = [{ kind: 'chooseTargets' as const, targets: [{ kind: 'player' as const, id: 'p2' }] }];
    s = castAuto(s, 'Lightning Bolt', { answers: bolt });
    const first = s.zones.stack[0]!;
    s = castAuto(s, 'Lightning Bolt', { answers: bolt });
    const second = s.zones.stack[1]!;
    s = pass(s);
    s = castAuto(s, 'Counterspell', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: first }] }] });
    s = castAuto(s, 'Counterspell', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: second }] }] });
    const view = viewFor(s, 'p2');
    const { container, unmount } = render(<GameBoard view={view} cardsMayOverlap />);
    const chips = inStack('.stack-targets .target-chip', container).map((c) => c.textContent);
    unmount();
    // top first: the second Counterspell (on the second Bolt, 3rd from the top), then the first (on the first Bolt, 4th from the top)
    expect(chips).toEqual(["Lightning Bolt (Alice's, on the stack): 3rd from the top", "Lightning Bolt (Alice's, on the stack): 4th from the top", 'Bob', 'Bob']);
  });
});
