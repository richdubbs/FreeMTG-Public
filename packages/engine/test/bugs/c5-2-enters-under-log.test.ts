/**
 * Bug C5-2: a permanent spell that a replacement effect puts onto the battlefield under another player's control (Gather Specimens) is logged as entering
 * under the control of the player who controls it after the move, not of the spell's controller (CR 608.3a, 614.1a, 616.1; unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { answer, scenario } from '../m5/helpers';
import { cast } from '../m5/cr-examples/helpers';
import { advanceTo, pass } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const SPECIMENS = card('Test Specimens', 'Instant', "If a creature would enter the battlefield under an opponent's control this turn, it enters under your control instead.");
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

function settle(s: GameState): GameState {
  for (let i = 0; i < 60; i++) {
    const d = s.pending as { kind: string } | null;
    if (!d || (d.kind === 'priority' && s.zones.stack.length === 0)) return s;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

describe('C5-2: the log names the player the permanent entered under', () => {
  const play = (specimens: boolean): GameState => {
    let s = scenario([], { defs: [SPECIMENS, BEAR], p1: { hand: ['Test Specimens'] }, p2: { hand: ['Test Bear'] } });
    s = advanceTo(s, 2, 'main1');
    s = pass(cast(s, 'Test Bear', [], 'p2'));
    if (specimens) s = cast(s, 'Test Specimens');
    return settle(s);
  };
  const entered = (s: GameState): string[] => s.log.map((e) => e.text).filter((t) => t.startsWith('Test Bear resolves and enters the battlefield'));
  it("Bob's creature spell that enters under Alice's control (Gather Specimens) is logged under Alice's control", () => {
    const s = play(true);
    const bear = Object.values(s.objects).find((o) => o.zone === 'battlefield' && s.defs[o.defId]!.name === 'Test Bear')!;
    expect(bear.controller).toBe('p1');
    expect(entered(s)).toEqual(["Test Bear resolves and enters the battlefield under Alice's control."]);
  }, 60_000);
  it('negative: without the replacement it is logged under its caster\'s control', () => {
    expect(entered(play(false))).toEqual(["Test Bear resolves and enters the battlefield under Bob's control."]);
  }, 60_000);
});
