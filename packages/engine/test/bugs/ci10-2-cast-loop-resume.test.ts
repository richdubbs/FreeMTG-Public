import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type Action, type GameState, type OracleCard } from '../../src/index';
import { clone } from '../../src/util/clone';
import { castAuto, scenario } from '../m3/scenario';

const card = (c: Partial<OracleCard>) => compileCard({ layout: 'normal', ...c } as OracleCard);
const defs = [
  card({ name: 'Sanguine Bond', mana_cost: '{3}{B}{B}', type_line: 'Enchantment', colors: ['B'], oracle_text: 'Whenever you gain life, target opponent loses that much life.' }),
  card({ name: 'Exquisite Blood', mana_cost: '{4}{B}', type_line: 'Enchantment', colors: ['B'], oracle_text: 'Whenever an opponent loses life, you gain that much life.' }),
];

const next = (s: GameState): Action => {
  const d = s.pending!;
  if (d.kind === 'priority') return { type: 'pass', player: d.player };
  if (d.kind === 'chooseTargets') return { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } };
  throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
};

/**
 * Shock at Bob with Sanguine Bond and Exquisite Blood, automatic passes: the whole drain runs inside the cast, with one target question per Bond trigger.
 * `fresh`: every answer is given to a copy of the state, which goes through the full re-run of the cast instead of going on from where it stopped.
 */
function drain(life: number, fresh = false): { s: GameState; ms: number; answers: number } {
  let s = scenario(['Shock', 'Mountain'], { defs, life, stops: { fullControl: false }, p1: { hand: ['Shock'], battlefield: ['Sanguine Bond', 'Exquisite Blood', 'Mountain'] } });
  const t0 = performance.now();
  s = castAuto(s, 'Shock', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
  let answers = 0;
  for (; answers < 5000 && !s.result; answers++) {
    const r = applyAction(fresh ? clone(s) : s, next(s));
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return { s, ms: performance.now() - t0, answers };
}

describe('a mandatory loop inside a cast costs the same per round however long it ran', () => {
  it('Sanguine Bond + Exquisite Blood: 400 life drain in time linear in its length, and Alice wins', () => {
    drain(20); // warm-up
    const short = drain(100);
    const long = drain(400);
    expect(short.s.result?.winner).toBe('p1');
    expect(long.s.result?.winner).toBe('p1');
    expect(long.answers).toBeGreaterThan(3.5 * short.answers);
    expect(long.ms).toBeLessThan(8_000);
    expect(long.ms / short.ms).toBeLessThan(6); // linear: about 4
  }, 300_000);

  it('going on from where the cast stopped gives exactly the game the full re-run of the cast gives', () => {
    const resumed = drain(40);
    const rerun = drain(40, true);
    expect(resumed.answers).toBe(rerun.answers);
    expect(JSON.stringify(resumed.s)).toBe(JSON.stringify(rerun.s));
  }, 300_000);
});
