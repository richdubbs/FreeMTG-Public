/**
 * A Clone of a transformed double-faced permanent's back face (CR 707.8, 712.8e) is drawn with its own picture, but its colors and type line are the
 * copied face's (CR 707.2): no "Color now" marker and no "Now:" type line, which say an effect changed them (CR 613.1d-e). Its nightbound or daybound
 * does not promise a transformation: it is not a double-faced card and can't transform (CR 701.27c, 712.9).
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { changedColorText } from '../../src/board/colorMarker';
import { cardSymbolsOf } from '../../src/board/cardSymbols';
import { changedTypeLine } from '../../src/board/GameBoard';
import { charsOf, copiedFaceOf, defOf, permanentInfo } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { cast, lands, onField, pick, resolveTop, scenario, target, TRANSFORM } from '../fix-qa-copy-rules/support';
import { tweak } from '../../../engine/test/m6/dfc/support';

const CATHAR = 'Brutal Cathar // Moonrage Brute';

function cloneOfMoonrageBrute(): { s: GameState; clone: string; brute: string } {
  // night, so Moonrage Brute stays as it is (CR 702.145f: at day a nightbound permanent transforms back)
  let s: GameState = tweak(scenario(['Clone', CATHAR, 'Island'], { p1: { hand: ['Clone', 'Test Turnabout'], battlefield: [CATHAR, ...lands('Island', 5)] }, defs: [TRANSFORM] }), (x) => { x.designations.dayNight = 'night'; });
  const brute = onField(s, CATHAR);
  s = resolveTop(cast(s, 'Test Turnabout', [target(brute)]));
  s = resolveTop(cast(s, 'Clone'), [pick(brute)]);
  return { s, clone: onField(s, 'Clone'), brute };
}

describe('a Clone of Moonrage Brute (the back face of Brutal Cathar)', () => {
  it('is a red Werewolf by its copy, not by a color- or type-changing effect', () => {
    const { s, clone } = cloneOfMoonrageBrute();
    const view = viewFor(s, 'p2');
    const o = view.objects[clone]!;
    const chars = charsOf(view, o)!;
    expect(chars.name).toBe('Moonrage Brute');
    expect(chars.colors).toEqual(['R']);
    expect(copiedFaceOf(view, o)?.name).toBe('Moonrage Brute');
    expect(changedColorText(view, o)).toBeNull();
    const lines = currentCharsLines(o, defOf(view, o), chars, view.chars?.[o.id], copiedFaceOf(view, o)).map((l) => l.key);
    expect(lines).not.toContain('colors');
    expect(lines).not.toContain('types');
    expect(changedTypeLine(chars, copiedFaceOf(view, o)?.typeLine)).toBeNull();
  });

  it('its nightbound says it can not transform; the real Moonrage Brute keeps the usual meaning', () => {
    const { s, clone, brute } = cloneOfMoonrageBrute();
    const view = viewFor(s, 'p1');
    const meaning = (id: string) => {
      const o = view.objects[id]!;
      return cardSymbolsOf({ view, obj: o, chars: charsOf(view, o), info: permanentInfo(view, o), nameOf: (x) => x, targetMarkers: [], promptMark: [] })
        .find((x) => x.title === 'Nightbound')?.meaning;
    };
    expect(meaning(clone)).toMatch(/can.t transform/);
    expect(meaning(brute)).toMatch(/Transforms back to its daybound front face/);
  });
});
