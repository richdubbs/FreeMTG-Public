/**
 * Cultivate (CR 701.23a, 701.20a, 608.2d): "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the
 * other into your hand, then shuffle." The search may find fewer (CR 701.23b); the second question says which found land goes where; both players' logs name the
 * revealed lands ("revealing them"), and the hand's land is named to the opponent because it was revealed.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { answer, castAuto, findAll, pass, scenario } from '../m3/scenario';

const CULTIVATE: CardDef = compileCard({ name: 'Cultivate', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: [],
  oracle_text: 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.' } as OracleCard);

type Choice = { kind: string; prompt: string; min: number; max: number; options: string[] };
function cast(): GameState {
  let s = scenario(['Forest', 'Island', 'Lightning Bolt'], { p1: { hand: ['Cultivate'], library: ['Forest', 'Lightning Bolt', 'Island'] }, defs: [CULTIVATE] });
  s = castAuto(s, 'Cultivate');
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
  return s;
}
const lines = (s: GameState, p: 'p1' | 'p2'): string[] => viewFor(s, p).log.map((l) => l.text);
const name = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

describe('Cultivate: two lands found, one to the battlefield, one to the hand', () => {
  it('the search asks for "up to two basic land cards", the second question says where each goes, the logs say "revealing them"', () => {
    let s = cast();
    const d = s.pending as unknown as Choice;
    expect(d.prompt).toBe('Search your library for up to two basic land cards (0 to 2, for Cultivate).');
    expect(d.min).toBe(0);
    expect(d.max).toBe(2);
    const forest = d.options.find((id) => name(s, id) === 'Forest')!;
    const island = d.options.find((id) => name(s, id) === 'Island')!;
    s = answer(s, { kind: 'chooseObjects', ids: [forest, island] } as DecisionAnswer);
    const second = s.pending as unknown as Choice;
    expect(second.kind).toBe('chooseObjects');
    expect(second.prompt).toMatch(/^Cultivate: choose 1 to put onto the battlefield tapped \(the rest go into .*hand\)/);
    expect([...second.options].sort()).toEqual([forest, island].sort());
    expect(lines(s, 'p2')).toContain('Alice searches their library and finds Forest, Island, revealing them.');
    // the searcher's own line says the cards were revealed too
    expect(lines(s, 'p1')).toContain('Alice searches their library and finds Forest, Island, revealing them.');
    s = answer(s, { kind: 'chooseObjects', ids: [island] } as DecisionAnswer);
    expect(findAll(s, 'Island', 'battlefield', 'p1')).toHaveLength(1);
    expect(findAll(s, 'Forest', 'hand', 'p1')).toHaveLength(1);
    expect(lines(s, 'p2')).toContain('Alice shuffles their library.');
  });
  it('one land found: "revealing it", and it goes onto the battlefield', () => {
    let s = cast();
    const d = s.pending as unknown as Choice;
    const forest = d.options.find((id) => name(s, id) === 'Forest')!;
    s = answer(s, { kind: 'chooseObjects', ids: [forest] } as DecisionAnswer);
    for (let i = 0; i < 3 && s.pending?.kind === 'chooseObjects'; i++) s = answer(s, { kind: 'chooseObjects', ids: [forest] } as DecisionAnswer);
    expect(lines(s, 'p2')).toContain('Alice searches their library and finds Forest, revealing it.');
    expect(lines(s, 'p1')).toContain('Alice searches their library and finds Forest, revealing it.');
    expect(findAll(s, 'Forest', 'battlefield', 'p1')).toHaveLength(1);
  });
});
