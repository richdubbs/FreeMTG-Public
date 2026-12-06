import { describe, expect, it } from 'vitest';
import { act, answer, find, scenario } from '../m3/scenario';
import { resolveTop, stackNames, target } from '../m5/cr-examples/helpers';
import type { GameState } from '../../src/index';

/** CR 702.62a, 702.63a: "when the last time counter is removed" triggers once, for the removal that leaves none. */
function timecraft(s: GameState, on: string, x: number): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Timecrafting', 'hand') });
  while (s.pending && s.pending.kind !== 'priority') {
    const d = s.pending;
    if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[0]!.id] });
    else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
    else if (d.kind === 'chooseTargets') s = answer(s, target(on));
    else s = answer(s, { kind: 'payCost', auto: true });
  }
  return resolveTop(s);
}

describe('last time counter removed', () => {
  it('vanishing: removing three time counters at once triggers once', () => {
    let s = scenario(['Ravaging Riftwurm', 'Timecrafting', 'Mountain'], { p1: { hand: ['Timecrafting'], battlefield: [{ name: 'Ravaging Riftwurm', counters: { time: 3 } }, 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    s = timecraft(s, find(s, 'Ravaging Riftwurm', 'battlefield'), 3);
    expect(stackNames(s)).toEqual(['ability of Ravaging Riftwurm']);
  }, 30000);

  it('vanishing: removing some but not the last counter does not trigger', () => {
    let s = scenario(['Ravaging Riftwurm', 'Timecrafting', 'Mountain'], { p1: { hand: ['Timecrafting'], battlefield: [{ name: 'Ravaging Riftwurm', counters: { time: 3 } }, 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    s = timecraft(s, find(s, 'Ravaging Riftwurm', 'battlefield'), 2);
    expect(stackNames(s)).toEqual([]);
  }, 30000);

  it('suspend: removing all three time counters from a suspended card at once triggers once', () => {
    let s = scenario(['Restore Balance', 'Timecrafting', 'Mountain'], { p1: { hand: ['Timecrafting'], exile: [{ name: 'Restore Balance', counters: { time: 3 } }], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    s = timecraft(s, find(s, 'Restore Balance', 'exile'), 3);
    expect(stackNames(s)).toEqual(['ability of Restore Balance']);
  }, 30000);
});
