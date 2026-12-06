/**
 * CR 707.8, 712.1, 701.27d: a Clone that copies the front face of a transforming double-faced permanent has only that face's characteristics: it is not itself
 * double-faced, so the table and the zoom do not say "Front face up (back: ...)" for it. The card it copies still does.
 */
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { doubleFaced, statusLines } from '../../src/cards/objectStatus';
import { defOf } from '../../src/board/model';
import { answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

const DELVER = 'Delver of Secrets // Insectile Aberration';

describe('CR 707.8: a Clone of Delver of Secrets is single-faced', () => {
  it('no front-face marker on the Clone, the marker on Delver of Secrets', () => {
    let s0 = scenario(['Clone', DELVER, 'Island'], { p1: { battlefield: [DELVER, 'Island', 'Island', 'Island', 'Island'], hand: ['Clone'] } });
    const delverId = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === DELVER)!;
    let s = castAuto(s0, 'Clone');
    s = passBoth(s);
    for (let guard = 0; guard < 5 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const d = s.pending as { kind: string };
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [delverId] });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    const view = viewFor(s, 'p1');
    const clone = view.objects[find(s, 'Clone', 'battlefield')]!;
    const delver = view.objects[delverId]!;
    expect(defOf(view, clone)?.name).toBe(DELVER);
    expect(statusLines(view, clone).map((l) => l.key)).not.toContain('dfc');
    expect(doubleFaced(view, clone, defOf(view, clone))).toBe(false);
    expect(statusLines(view, delver).map((l) => l.text)).toContain('Front face up (back: Insectile Aberration)');
    expect(doubleFaced(view, delver, defOf(view, delver))).toBe(true);
  });
});
