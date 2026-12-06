/**
 * Bug W3-1: Ertai's Meddling: "the player puts it onto the stack as a copy of the original spell": "the player" is the exiled spell's controller, who puts
 * the copy on the stack and controls it (CR 707.10, 702.62a).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const card = (name: string, type: string, text: string, cost = '{0}'): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
const MEDDLE = card("Ertai's Meddling", 'Instant', "X can't be 0.\nTarget spell's controller exiles it with X delay counters on it.\nAt the beginning of each of that player's upkeeps, if that card is exiled, remove a delay counter from it. If the card has no delay counters on it, the player puts it onto the stack as a copy of the original spell.", '{X}{U}');
const GAIN = card('Test Gain', 'Sorcery', 'You gain 5 life.');
const LAND = card('Test Land', 'Land', '{T}: Add {U}.');
const LIB = Array(12).fill('Test Land') as string[];
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

function run(s0: GameState, stop: (s: GameState) => boolean, target?: () => string): GameState {
  let s = s0;
  for (let i = 0; i < 300 && !stop(s) && s.pending; i++) {
    const p = s.pending;
    if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 } as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && target) s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target() }] } as never);
    else break;
  }
  return s;
}

describe("W3-1: Ertai's Meddling's copy is the exiled spell's controller's", () => {
  it('the spell of p1 exiled by p2 comes back as a copy p1 controls', () => {
    const s0 = scenario([], { defs: [MEDDLE, GAIN, LAND], p1: { hand: ['Test Gain'], library: LIB }, p2: { hand: ["Ertai's Meddling"], battlefield: ['Test Land', 'Test Land', 'Test Land'], library: LIB } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gain', 'hand', 'p1') });
    s = run(s, (t) => t.pending?.kind === 'priority' && t.pending.player === 'p2');
    const gain = s.zones.stack[0]!;
    s = act(s, { type: 'cast', player: 'p2', card: find(s, "Ertai's Meddling", 'hand', 'p2') });
    s = run(s, (t) => t.zones.exile.some((id) => t.objects[id]!.defId === 'Test Gain'), () => gain);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Gain')).toBe(true);
    const [a, b] = [life(s, 'p1'), life(s, 'p2')];
    let copyController: string | undefined;
    s = run(s, (t) => {
      const c = t.zones.stack.find((id) => t.objects[id]!.defId === 'Test Gain');
      if (c !== undefined) copyController = t.objects[c]!.controller;
      return life(t, 'p1') !== a || life(t, 'p2') !== b;
    });
    expect(copyController).toBe('p1');
    expect(life(s, 'p1')).toBe(a + 5);
    expect(life(s, 'p2')).toBe(b);
  });
});
