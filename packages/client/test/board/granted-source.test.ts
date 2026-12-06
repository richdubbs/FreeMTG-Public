import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { cardSymbolsOf } from '../../src/board/cardSymbols';
import { grantedMarkers } from '../../src/board/Markers';
import { charsOf, permanentInfo } from '../../src/board/model';
import { castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

/** Grizzly Bears with Rancor cast on it. */
function enchanted() {
  let s = scenario(['Rancor', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Rancor'], battlefield: ['Forest', 'Grizzly Bears'] } });
  const bears = find(s, 'Grizzly Bears', 'battlefield');
  s = passBoth(castAuto(s, 'Rancor', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] }));
  expect(s.objects[find(s, 'Rancor', 'battlefield')]!.attachedTo).toBe(bears);
  return { s, bears };
}

describe('a granted ability names the card that gave it (CR 613.1f)', () => {
  it('Rancor on Grizzly Bears: "Gained from Rancor", for both players', () => {
    const { s, bears } = enchanted();
    for (const p of ['p1', 'p2'] as const) {
      const m = grantedMarkers(viewFor(s, p), s.objects[bears]!);
      expect(m.map((x) => [x.text, x.from, x.rule])).toEqual([['Has: Trample', 'Rancor', 'Gained from Rancor, not printed on the card (CR 613.1f)']]);
    }
  });

  it('a spell: "Gained from Temur Battle Rage"', () => {
    let s = scenario(['Temur Battle Rage', 'Grizzly Bears', 'Mountain'], {
      p1: { hand: ['Temur Battle Rage'], battlefield: [{ name: 'Grizzly Bears', since: 0 }, 'Mountain', 'Mountain'] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = passBoth(castAuto(s, 'Temur Battle Rage', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] }));
    expect(grantedMarkers(viewFor(s, 'p2'), s.objects[bears]!).map((x) => x.from)).toEqual(['Temur Battle Rage']);
  });

  it('the trample symbol of the zoom says where it came from', () => {
    const { s, bears } = enchanted();
    const view = viewFor(s, 'p1');
    const o = s.objects[bears]!;
    const syms = cardSymbolsOf({ view, obj: o, chars: charsOf(view, o), info: permanentInfo(view, o), nameOf: (id: string) => id, targetMarkers: [], promptMark: [] });
    const trample = syms.find((x) => /trample/i.test(x.title));
    expect(trample?.meaning).toMatch(/Gained from Rancor\.$/);
  });
});
