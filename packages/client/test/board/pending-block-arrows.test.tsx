/**
 * While the viewer declares blockers, each block picked so far is drawn as a block arrow from the blocker to its attacker, before the blocks are confirmed
 * (CR 509.1a), as picked attackers already point at their targets; the declared blocks keep their arrows after Confirm (CR 509.1).
 */
import { render } from '@testing-library/react';
import { viewFor } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { declareAttackers, declareBlockers, findAll, scenario, toDeclareAttackers, toDeclareBlockers } from '../prompts/harness';

function atBlocks() {
  let s = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } });
  s = toDeclareAttackers(s);
  const a = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
  s = toDeclareBlockers(declareAttackers(s, a.map((x) => [x])));
  return { s, a, b: findAll(s, 'Hill Giant', 'battlefield', 'p2') };
}
const blockArrows = (c: HTMLElement) => c.querySelectorAll('.arrow-line.arrow-block').length;

describe('block arrows while blockers are picked', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 0);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('draws one block arrow per picked block (two blockers on one attacker), none before a pick', () => {
    const { s, a, b } = atBlocks();
    expect(s.pending).toMatchObject({ kind: 'declareBlockers', player: 'p2' });
    const view = viewFor(s, 'p2');
    const none = render(<GameBoard view={view} interaction={{ selectable: [], selected: [] }} />);
    expect(blockArrows(none.container)).toBe(0);
    none.unmount();
    const picked = render(<GameBoard view={view} interaction={{ selectable: [], selected: [], pendingBlocks: [[b[0]!, a[0]!], [b[1]!, a[0]!]] }} />);
    expect(blockArrows(picked.container)).toBe(2);
  });

  it('the attacking player sees no picked blocks of the other player, only the declared ones', () => {
    const { s, a, b } = atBlocks();
    const other = render(<GameBoard view={viewFor(s, 'p1')} interaction={{ selectable: [], selected: [], pendingBlocks: [[b[0]!, a[0]!]] }} />);
    expect(blockArrows(other.container)).toBe(0);
    other.unmount();
    const done = declareBlockers(s, [[b[0]!, a[0]!]]);
    const after = render(<GameBoard view={viewFor(done, 'p1')} interaction={{ selectable: [], selected: [] }} />);
    expect(blockArrows(after.container)).toBe(1);
  });
});
