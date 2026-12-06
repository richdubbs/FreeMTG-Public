/**
 * CR 122.5: moving counters removes them from the first object and puts them on the second; a replacement of the putting (Hardened Scales, CR 614.1a) changes
 * only how many are put. The log says how many left The Ozolith (3) and how many were put on the creature (4).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { defs } from './oracle';

describe('CR 122.5: The Ozolith moves 3 counters onto Walking Ballista under Hardened Scales', () => {
  it('logs 3 moved from The Ozolith and 4 put on the Ballista', () => {
    let s: GameState = scenario(['Hardened Scales'], {
      defs: defs('The Ozolith', 'Walking Ballista'),
      p1: { battlefield: ['Hardened Scales', { name: 'The Ozolith', counters: { '+1/+1': 3 } }, { name: 'Walking Ballista', counters: { '+1/+1': 2 } }] },
    });
    const oz = find(s, 'The Ozolith', 'battlefield');
    const ballista = find(s, 'Walking Ballista', 'battlefield');
    const before = s.log.length;
    for (let i = 0; i < 30 && (s.objects[oz]!.counters['+1/+1'] ?? 0) > 0; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ballista }] });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(s.objects[ballista]!.counters['+1/+1']).toBe(6);
    const log = s.log.slice(before).map((l) => l.text);
    expect(log.filter((l) => /moved from The Ozolith/.test(l))).toEqual(['3 +1/+1 counters moved from The Ozolith onto Walking Ballista: 4 are put on it.']);
  });
});
