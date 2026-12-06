/**
 * A Room door's "When you unlock this door" trigger names that door in its log line (CR 709.5), also when the Room is fully unlocked by it, not the
 * Room's combined name ("When you unlock Cramped Vents // Access Maze").
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, castAuto, find, legal, pass, scenario } from '../m3/scenario';

const ROOM = 'Cramped Vents // Access Maze';
const BEAR = compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Bear', oracle_text: '', power: '2', toughness: '2', colors: ['G'], keywords: [] } as OracleCard);

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
function resolveAll(s: GameState): GameState {
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [[(s.pending as unknown as { options?: string[][] }).options?.[0]?.[0] ?? find(s, 'Test Bear', 'battlefield', 'p2')]] } as unknown as DecisionAnswer);
    else s = pass(s);
  }
  return s;
}

describe('Room door trigger names the door', () => {
  it('CR 709.5: unlocking the second door logs "When you unlock Cramped Vents"', () => {
    let s = toMain(scenario([ROOM, 'Swamp'], { p1: { hand: [ROOM], battlefield: Array(11).fill('Swamp') }, p2: { battlefield: ['Test Bear'] }, defs: [BEAR] }));
    s = resolveAll(castAuto(s, ROOM, { face: 1 }));
    const unlock = legal(s, 'p1').find((a) => /^Unlock Cramped Vents/.test(a.label));
    expect(unlock).toBeDefined();
    const start = s.log.length;
    s = act(s, unlock!.action);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    const lines = s.log.slice(start).map((e) => e.text);
    const trig = lines.find((l) => / triggers: /.test(l));
    expect(trig).toMatch(/: When you unlock Cramped Vents, /);
    expect(trig).not.toMatch(/unlock Cramped Vents \/\/ Access Maze/);
  });
});
