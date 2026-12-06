/**
 * M9: a land is "tapped for mana" only when a mana ability of it with {T} in its cost is activated (CR 106.12, 605.1b; cited from memory). A storage land's
 * "{1}, Remove X storage counters from this land: Add X mana" has no {T}, so it does not trigger Wild Growth.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type DecisionAnswer, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pool, put, scenario } from '../m3/scenario';

const oc = (name: string, mana_cost: string, type_line: string, oracle_text: string) => compileCard({ name, layout: 'normal', mana_cost, type_line, oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const WILD_GROWTH = oc('Wild Growth', '{G}', 'Enchantment — Aura', 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.');
const POOLS = oc('Calciform Pools', '', 'Land', '{T}: Add {C}.\n{1}, {T}: Put a storage counter on this land.\n{1}, Remove X storage counters from this land: Add X mana in any combination of {W} and/or {U}.');
const SPRAWL_FREE = oc('Test Tap Bonus', '{G}', 'Enchantment', 'Whenever you tap a land for mana, add an additional {G}.');
const FOR_C = oc('Test Colorless Bonus', '{G}', 'Enchantment', 'Whenever you tap a land for {C}, add an additional {C}.');

function board(extra: string[] = []): { s: GameState; pools: string } {
  const s = scenario([], { p1: { battlefield: [{ name: 'Calciform Pools', counters: { storage: 2 } } as never, ...extra] }, defs: [WILD_GROWTH, POOLS, SPRAWL_FREE, FOR_C] });
  return { s, pools: find(s, 'Calciform Pools', 'battlefield', 'p1') };
}

function run(s0: GameState, source: string, label: RegExp): GameState {
  let s = act(s0, legalActions(s0, 'p1').find((a) => a.object === source && label.test(a.label))!.action);
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    const k = s.pending.kind;
    const a: DecisionAnswer = k === 'chooseNumber' ? { kind: 'chooseNumber', n: 2 } : k === 'payCost' ? { kind: 'payCost', auto: true } : { kind: 'chooseColor', color: 'W' } as DecisionAnswer;
    s = answer(s, a);
  }
  return s;
}

describe('M9: "tapped for mana" triggers of lands need the {T}', () => {
  it('Wild Growth on Calciform Pools: removing two storage counters adds WW and nothing more; {T}: Add {C} still adds {G}', () => {
    const a = board();
    a.s.objects[put(a.s, 'p1', 'battlefield', 'Wild Growth')]!.attachedTo = a.pools;
    a.s.players[0]!.manaPool.push({ type: 'C' } as never);
    expect(pool(run(a.s, a.pools, /Remove X/), 'p1')).toBe('WW');
    const b = board();
    b.s.objects[put(b.s, 'p1', 'battlefield', 'Wild Growth')]!.attachedTo = b.pools;
    expect(pool(run(b.s, b.pools, /\{T\}: Add \{C\}/), 'p1')).toBe('CG');
  });
  it('"Whenever you tap a land for mana" and "for {C}" do not see the storage ability either', () => {
    for (const bonus of ['Test Tap Bonus', 'Test Colorless Bonus']) {
      const a = board([bonus]);
      a.s.players[0]!.manaPool.push({ type: 'W' } as never);
      expect(pool(run(a.s, a.pools, /Remove X/), 'p1')).toBe('WW');
      const b = board([bonus]);
      expect(pool(run(b.s, b.pools, /\{T\}: Add \{C\}/), 'p1')).toBe(bonus === 'Test Tap Bonus' ? 'CG' : 'CC');
    }
  });
  it('the three wordings ask for the {T} (`tapped`)', () => {
    expect(JSON.stringify(WILD_GROWTH.faces?.[0]?.abilities ?? (WILD_GROWTH as never as { abilities: unknown }).abilities)).toContain('"tapped":true');
    for (const d of [SPRAWL_FREE, FOR_C]) expect(JSON.stringify(d)).toContain('"tapped":true');
  });
});
