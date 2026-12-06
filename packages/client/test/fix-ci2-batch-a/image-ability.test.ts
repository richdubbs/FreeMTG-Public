/**
 * CR 707.9b, 613.1f: a copy effect's exception that adds an ability (Phantasmal Image: "except it's an Illusion in addition to its other types and it has
 * 'When this creature becomes the target of a spell or ability, sacrifice it.'") is part of the copy's characteristics; the picture shows only the copied
 * card's printed text, so the zoom says what the copy has besides.
 */
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { charsOf, defOf } from '../../src/board/model';
import { answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

describe('the zoom of a Phantasmal Image copy', () => {
  it('says it has the sacrifice ability, besides the Illusion type', () => {
    let s = scenario(['Phantasmal Image', 'Grizzly Bears', 'Island'], { p1: { battlefield: ['Grizzly Bears', 'Island', 'Island'], hand: ['Phantasmal Image'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = castAuto(s, 'Phantasmal Image');
    s = passBoth(s);
    for (let guard = 0; guard < 5 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const d = s.pending as { kind: string };
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [bears] });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    const view = viewFor(s, 'p1');
    const image = view.objects[find(s, 'Phantasmal Image', 'battlefield')]!;
    const lines = currentCharsLines(image, defOf(view, image), charsOf(view, image)).map((l) => l.text);
    expect(lines).toContain('Now: Creature — Bear Illusion');
    expect(lines.some((l) => /becomes the target of a spell or ability, sacrifice it/.test(l))).toBe(true);
  });
});
