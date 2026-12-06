/**
 * The card zoom of a permanent whose types an effect changed shows its current type line once (CR 613.1d, 305.7): the note under the picture, not a second
 * "Now:" line in the status list.
 */
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { changedTypeLine, zoomStatusLines } from '../../src/board/GameBoard';
import { charsOf, defOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { find, scenario } from '../../../engine/test/m3/scenario';

describe('the zoom\'s current type line', () => {
  it('Dark Depths under Blood Moon: one "Now:" line, and the abilities line is kept', () => {
    const s = scenario(['Blood Moon', 'Dark Depths', 'Swamp'], { p1: { battlefield: ['Blood Moon', 'Swamp'] }, p2: { battlefield: ['Dark Depths'] } });
    const view = viewFor(s, 'p1');
    const depths = view.objects[find(s, 'Dark Depths', 'battlefield')]!;
    const def = defOf(view, depths);
    const chars = charsOf(view, depths);
    const note = changedTypeLine(chars, def?.faces[0]?.typeLine);
    expect(note).toBe('Legendary Snow Land — Mountain');
    const lines = zoomStatusLines(currentCharsLines(depths, def, chars), note).map((l) => l.text);
    const nows = [`Now: ${note}`, ...lines].filter((t) => t.startsWith('Now:'));
    expect(nows).toEqual(['Now: Legendary Snow Land — Mountain']);
    expect(lines).toContain('Has none of its printed abilities');
  });

  it('without the note under the picture the status list keeps its "Now:" line', () => {
    const lines = [{ key: 'types', text: 'Now: Creature — Elf' }, { key: 'colors', text: 'Now black' }];
    expect(zoomStatusLines(lines, null)).toEqual(lines);
    expect(zoomStatusLines(lines, 'Creature — Elf')).toEqual([{ key: 'colors', text: 'Now black' }]);
  });
});
