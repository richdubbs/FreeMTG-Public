import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { grantedMarkers } from '../../src/board/Markers';
import { castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

describe('granted abilities from a real game (CR 613.1f)', () => {
  it('Temur Battle Rage: the creature shows that it has double strike until end of turn; before the spell it shows nothing', () => {
    let s = scenario(['Temur Battle Rage', 'Grizzly Bears', 'Mountain'], {
      p1: { hand: ['Temur Battle Rage'], battlefield: [{ name: 'Grizzly Bears', since: 0 }, 'Mountain', 'Mountain'] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(grantedMarkers(viewFor(s, 'p1'), s.objects[bears]!)).toEqual([]);
    s = castAuto(s, 'Temur Battle Rage', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    s = passBoth(s);
    const m = grantedMarkers(viewFor(s, 'p2'), s.objects[bears]!);
    expect(m.map((x) => x.text)).toEqual(['Has: Double strike until end of turn']);
  });
});
