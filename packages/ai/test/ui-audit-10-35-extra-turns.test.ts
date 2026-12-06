/**
 * A spell whose delayed triggered ability makes its caster lose the game (CR 603.7, 104.3e): Final Fortune ("Take an extra turn after this one. At the beginning
 * of that turn's end step, you lose the game.") and Glorious End ("End the turn. At the beginning of your next end step, you lose the game.") are not cast
 * with nothing that could win in time; with an attack that is lethal through the opponent's blockers, Final Fortune is still allowed.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const oracle = (name: string, mana_cost: string, type_line: string, oracle_text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost, type_line, oracle_text, colors: ['R'], keywords: [] } as never);
const FINAL_FORTUNE = oracle('Final Fortune', '{R}{R}', 'Instant', "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.");
const GLORIOUS_END = oracle('Glorious End', '{2}{R}', 'Instant', 'End the turn. At the beginning of your next end step, you lose the game.');

const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };

/** Both players played by the bot until turn `until` begins or the game ends; the names of the spells p2 cast. */
function play(p1: Zones, p2: Zones, until: number, life?: number): { s: GameState; cast: string[] } {
  let s = scenario(['Mountain', 'Grizzly Bears'], { p1, p2, defs: [FINAL_FORTUNE, GLORIOUS_END], ...(life !== undefined ? { life } : {}) });
  const cast: string[] = [];
  for (let n = 0; !s.result && s.turn.number < until && n < 1500; n++) {
    const a = ai(s);
    if (s.pending!.player === 'p2' && a.type === 'cast') cast.push(s.defs[s.objects[a.card]!.defId]!.name);
    s = act(s, a);
  }
  return { s, cast };
}
const M = (n: number): string[] => Array(n).fill('Mountain') as string[];

describe('spells that make their caster lose the game later', () => {
  it('Final Fortune and Glorious End stay in hand with no creature to win with', () => {
    const { s, cast } = play({ battlefield: M(3) }, { hand: ['Final Fortune', 'Glorious End'], battlefield: M(5) }, 4);
    expect(cast).toEqual([]);
    expect(s.result).toBeFalsy();
  });
  it('Final Fortune alone stays in hand too (it was cast in the opponent\'s turn with an empty board, and lost the game)', () => {
    const { s, cast } = play({ battlefield: M(3) }, { hand: ['Final Fortune'], battlefield: M(2) }, 4);
    expect(cast).toEqual([]);
    expect(s.result).toBeFalsy();
  });
  it('Final Fortune with an attack that cannot be blocked enough to survive: the bot does not lose to it', () => {
    const { s } = play({ battlefield: M(3) }, { hand: ['Final Fortune'], battlefield: [...M(5), 'Grizzly Bears', 'Grizzly Bears'] }, 6, 4);
    expect(s.result?.winner).toBe('p2');
  });
});
