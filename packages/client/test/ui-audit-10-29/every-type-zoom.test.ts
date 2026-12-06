/**
 * The close-up of a permanent with every creature type (CR 205.3m): a changeling (CR 702.73a) prints it, so its close-up has no "Now:" line; a creature an
 * effect gives every creature type (Maskwood Nexus, CR 613.1d) says "every creature type" rather than listing the hundreds of types one by one.
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { changedTypeLine, zoomStatusLines } from '../../src/board/GameBoard';
import { charsOf, defOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { find, scenario } from '../fix-qa-copy-rules/support';

const nowLines = (s: GameState, name: string) => {
  const view = viewFor(s, 'p1');
  const o = view.objects[find(s, name, 'battlefield')]!;
  const def = defOf(view, o);
  const chars = charsOf(view, o);
  const note = changedTypeLine(chars, def?.faces[0]?.typeLine);
  return [...(note === null ? [] : [`Now: ${note}`]), ...zoomStatusLines(currentCharsLines(o, def, chars), note).map((l) => l.text)].filter((t) => t.startsWith('Now:'));
};

describe('the close-up type line of a creature with every creature type', () => {
  it('Changeling Berserker: no "Now:" line (its printed changeling gives it every type)', () => {
    const s = scenario(['Changeling Berserker'], { p1: { battlefield: ['Changeling Berserker'] } });
    expect(nowLines(s, 'Changeling Berserker')).toEqual([]);
  });
  it('Grizzly Bears under Maskwood Nexus: "Now: Creature — every creature type"', () => {
    const s = scenario(['Maskwood Nexus', 'Grizzly Bears'], { p1: { battlefield: ['Maskwood Nexus', 'Grizzly Bears'] } });
    expect(nowLines(s, 'Grizzly Bears')).toEqual(['Now: Creature — every creature type']);
  });
  it('a changeling under Maskwood Nexus: still no "Now:" line', () => {
    const s = scenario(['Maskwood Nexus', 'Changeling Berserker'], { p1: { battlefield: ['Maskwood Nexus', 'Changeling Berserker'] } });
    expect(nowLines(s, 'Changeling Berserker')).toEqual([]);
  });
});
