import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { cardSymbolsOf } from '../../src/board/cardSymbols';
import { charsOf, permanentInfo, targetName } from '../../src/board/model';
import { castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

/** The zoom's callouts for the creature's granted keywords, as each player sees them. */
function granted(s: GameState, id: string, viewer: string) {
  const view = viewFor(s, viewer);
  const o = view.objects[id]!;
  const items = cardSymbolsOf({ view, obj: o, chars: charsOf(view, o), info: permanentInfo(view, o), nameOf: (x) => targetName(view, x), targetMarkers: [], promptMark: [] });
  return items.filter((i) => i.tone === 'granted').map((i) => ({ title: i.title, meaning: i.meaning }));
}

describe('card zoom: how long a gained keyword lasts and what gave it (CR 613.1f, 611.2a)', () => {
  it('Temur Battle Rage: "Double strike (granted until end of turn)", gained from Temur Battle Rage; Rancor\'s trample has no end and names Rancor; for both players', () => {
    let s = scenario(['Grizzly Bears', 'Temur Battle Rage', 'Rancor', 'Forest', 'Mountain'], {
      p1: { hand: ['Temur Battle Rage', 'Rancor'], battlefield: [{ name: 'Grizzly Bears', since: 0 }, 'Forest', 'Mountain', 'Mountain'] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(granted(s, bears, 'p1')).toEqual([]);
    s = castAuto(s, 'Rancor', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    s = passBoth(s);
    s = castAuto(s, 'Temur Battle Rage', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    s = passBoth(s);
    for (const viewer of ['p1', 'p2']) {
      const g = granted(s, bears, viewer);
      const strike = g.find((x) => x.title.startsWith('Double strike'));
      const trample = g.find((x) => x.title.startsWith('Trample'));
      expect(strike?.title).toBe('Double strike (granted until end of turn)');
      expect(strike?.meaning).toContain('Gained from Temur Battle Rage until end of turn.');
      expect(trample?.title).toBe('Trample (granted)');
      expect(trample?.meaning).toContain('Gained from Rancor.');
    }
  });
});
