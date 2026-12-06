import { describe, expect, it } from 'vitest';
import { getChars } from '../../src/index';
import { act, find, findAll, scenario } from '../m3/scenario';

/** N Giant Growths cast one by one on Grizzly Bears (N Forests pay for them), then all resolved: the time per cast and per resolution, in ms. */
function pumpStack(N: number): { cast: number; resolve: number } {
  let s = scenario(['Giant Growth', 'Forest', 'Grizzly Bears'], { p1: { hand: Array(N).fill('Giant Growth'), battlefield: ['Grizzly Bears', ...Array(N).fill('Forest')] } });
  const bear = find(s, 'Grizzly Bears', 'battlefield');
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    s = act(s, { type: 'cast', player: 'p1', card: findAll(s, 'Giant Growth', 'hand')[0]! });
    while (s.pending && s.pending.kind !== 'priority') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: s.pending.kind === 'payCost' ? { kind: 'payCost', auto: true } : { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } });
  }
  const cast = performance.now() - t0;
  const t1 = performance.now();
  while (s.zones.stack.length) s = act(s, { type: 'pass', player: s.pending!.player });
  const resolve = performance.now() - t1;
  expect(getChars(s, bear).power).toBe(String(2 + 3 * N));
  return { cast: cast / N, resolve: resolve / N };
}

// Many continuous effects at once: each action costs about the same at the end of a stack of pump spells as at the start. Measured as a ratio within
// one run (the cost per action with 200 pumps against 25, the best of two runs each), so the check does not depend on how fast or how loaded the
// machine is. With 8 times the pumps (and 8 times the Forests and cards in hand) a resolution costs about 4 to 6 times as much and a cast about 4 to 7
// times (each grows with the size of the game); when every resolution rechecked each pump effect against every other, a resolution cost about 30 times
// as much. The cast limit only catches growth worse than the game's size (an all-pairs check per cast would be about 64 times).
describe('U-4: a stack of pump spells', () => {
  it('200 Giant Growths on Grizzly Bears: a resolution costs under 12 times, and a cast under 16 times, what it costs with 25', () => {
    pumpStack(25); // warm-up: the first run also compiles the code paths
    const few = [pumpStack(25), pumpStack(25)];
    const many = [pumpStack(200), pumpStack(200)];
    const best = (runs: { cast: number; resolve: number }[], k: 'cast' | 'resolve') => Math.min(...runs.map((r) => r[k]));
    expect(best(many, 'resolve') / best(few, 'resolve')).toBeLessThan(12);
    expect(best(many, 'cast') / best(few, 'cast')).toBeLessThan(16);
  }, 300_000);
});
