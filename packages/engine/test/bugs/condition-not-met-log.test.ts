/**
 * CR 608.2c: an ability whose only instruction is "<do something> if <condition>" (infusion: "put two +1/+1 counters on it if you gained life this turn") and
 * whose condition is false as it resolves does nothing; the log says why instead of a bare "The ability of X resolves.".
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
function cast(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return s;
}
const resolveAll = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = passBoth(s); return s; };

describe('an "if" that is not met: the resolution line says so', () => {
  const EDUCATOR = card('Test Educator', 'Creature — Treefolk Druid', 'When this creature enters, put two +1/+1 counters on it if you gained life this turn.', ['4', '4']);
  const SALVE = card('Test Salve', 'Instant', 'You gain 2 life.');
  it('no life gained: "does nothing" with the condition quoted, and no counters', () => {
    let s = scenario([], { p1: { hand: ['Test Educator'] }, defs: [EDUCATOR, SALVE] });
    const n = s.log.length;
    s = resolveAll(cast(s, 'Test Educator'));
    const text = s.log.slice(n).map((l) => l.text);
    expect(text).toContain('The ability of Test Educator resolves and does nothing: "you gained life this turn" is not true.');
    expect(text).not.toContain('The ability of Test Educator resolves.');
    expect(s.objects[find(s, 'Test Educator', 'battlefield', 'p1')]!.counters['+1/+1'] ?? 0).toBe(0);
  });
  it('life gained: the counters are put on it, nothing about a condition', () => {
    let s = scenario([], { p1: { hand: ['Test Educator', 'Test Salve'] }, defs: [EDUCATOR, SALVE] });
    s = resolveAll(cast(s, 'Test Salve'));
    const n = s.log.length;
    s = resolveAll(cast(s, 'Test Educator'));
    expect(s.log.slice(n).map((l) => l.text).join('\n')).not.toMatch(/does nothing/);
    expect(s.objects[find(s, 'Test Educator', 'battlefield', 'p1')]!.counters['+1/+1']).toBe(2);
  });
});
