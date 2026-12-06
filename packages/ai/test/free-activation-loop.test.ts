/**
 * An activated ability that costs nothing to activate ({0}, or {X} with X = 0) is activated by the bot at most once per turn from each source: scored
 * on its own at every priority it would be chosen again each time it resolved, and the priority round would never end (CR 117.4, 733 shortcuts).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const SOOTHSAYING = compileCard({
  name: 'Soothsaying', layout: 'normal', mana_cost: '{U}', type_line: 'Enchantment', colors: ['U'],
  oracle_text: '{3}{U}{U}: Shuffle your library.\n{X}: Look at the top X cards of your library, then put them back in any order.',
} as OracleCard);

/** Plays `steps` actions: the bot answers for `bot`, the other player only passes. Returns the most activations of one ability in one turn and the last state. */
function run(s0: GameState, bot: 'p1' | 'p2', steps = 400): { activations: number; s: GameState } {
  let s = s0;
  const perTurn = new Map<string, number>();
  for (let i = 0; i < steps && !s.result && s.pending; i++) {
    const p = s.pending;
    const v = viewFor(s, p.player);
    const a = p.kind === 'priority' && p.player !== bot ? { type: 'pass' as const, player: p.player } : chooseAction(v, v.pending!, 'free-' + i);
    if (a.type === 'activate') { const k = `${s.turn.number}|${a.source}|${a.ability}`; perTurn.set(k, (perTurn.get(k) ?? 0) + 1); }
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return { activations: Math.max(0, ...perTurn.values()), s };
}

describe('the bot and a free activated ability', () => {
  it('Soothsaying {X}: not activated over and over', () => {
    const defs: CardDef[] = [SOOTHSAYING];
    const s0 = scenario(['Island'], { defs, p1: { battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Soothsaying', 'Island', 'Island'] } });
    const { activations, s } = run(s0, 'p2');
    expect(activations).toBe(1);
    expect(s.turn.number).toBeGreaterThan(4);
  });

  it('Dark Maze {0}: not activated over and over', () => {
    const s0 = scenario(['Dark Maze', 'Island'], { p1: { battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Dark Maze', 'Island', 'Island'] } });
    const { activations, s } = run(s0, 'p2');
    expect(activations).toBe(1);
    expect(s.turn.number).toBeGreaterThan(4);
  });

  it('Shaman en-Kor {0}: not activated over and over', () => {
    const s0 = scenario(['Shaman en-Kor', 'Plains', 'Grizzly Bears'], {
      p1: { battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Shaman en-Kor', 'Grizzly Bears', 'Plains', 'Plains'] },
    });
    const { activations, s } = run(s0, 'p2');
    expect(activations).toBe(1);
    expect(s.turn.number).toBeGreaterThan(4);
  });

  it('Sage of Hours, "remove all +1/+1 counters" with none: not activated over and over', () => {
    const s0 = scenario(['Sage of Hours', 'Island'], { p1: { battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Sage of Hours', 'Island', 'Island'] } });
    const { activations, s } = run(s0, 'p2');
    expect(activations).toBeLessThanOrEqual(1);
    expect(s.turn.number).toBeGreaterThan(4);
  });
});
