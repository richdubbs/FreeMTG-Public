/**
 * CR 702.150a, 616.1e, 614.15, 122.6 (checked against the 2026-09-25 text): compleated and a counters replacement (Doubling Season) both modify the loyalty
 * counters a planeswalker enters with; neither is a self-replacement effect, so the permanent's controller chooses the order: doubling first gives
 * 2 x 5 - 2 = 8, compleated first gives (5 - 2) x 2 = 6.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

const WALKER = compileCard({
  name: 'Test Compleat One', layout: 'normal', mana_cost: '{2}{B/P}', type_line: 'Legendary Planeswalker — Test', colors: ['B'], loyalty: '5',
  oracle_text: 'Compleated ({B/P} can be paid with {B} or 2 life. If life was paid, this planeswalker enters with two fewer loyalty counters.)\n+1: You gain 1 life.',
} as OracleCard);
const DOUBLER = compileCard({
  name: 'Test Counter Doubler', layout: 'normal', mana_cost: '{0}', type_line: 'Enchantment', colors: ['G'],
  oracle_text: 'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.',
} as OracleCard);

const loyalty = (s: GameState): number | undefined => {
  const id = s.zones.battlefield.find((x) => s.defs[s.objects[x]!.defId]!.name === 'Test Compleat One');
  return id === undefined ? undefined : s.objects[id]!.counters['loyalty'] ?? 0;
};
function cast(withDoubler: boolean, first?: RegExp): { s: GameState; asked: string[] } {
  const s0 = scenario(['Plains'], { defs: [WALKER, DOUBLER], p1: { hand: ['Test Compleat One'], battlefield: ['Plains', 'Plains', ...(withDoubler ? ['Test Counter Doubler'] : [])] } });
  let s = castAuto(s0, 'Test Compleat One');
  const asked: string[] = [];
  for (let i = 0; i < 20 && s.pending; i++) {
    const d = s.pending;
    if (d.kind === 'chooseReplacement') {
      asked.push(...d.options.map((o) => o.label));
      s = answer(s, { kind: 'chooseReplacement', id: d.options.find((o) => first!.test(o.label))!.id });
    } else if (d.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, asked };
}

describe('compleated is ordered with the other replacement effects (CR 616.1e)', () => {
  it('doubling first: 8 loyalty', () => {
    const r = cast(true, /Doubler/);
    expect(r.asked.some((l) => /Compleated/.test(l))).toBe(true);
    expect(r.s.players[0]!.life).toBe(18);
    expect(loyalty(r.s)).toBe(8);
  });
  it('compleated first: 6 loyalty', () => {
    const r = cast(true, /Compleated/);
    expect(loyalty(r.s)).toBe(6);
  });
  it('without a doubler nothing is asked: 3 loyalty', () => {
    const r = cast(false);
    expect(r.asked).toEqual([]);
    expect(loyalty(r.s)).toBe(3);
  });
});
