/**
 * Commander group F, third wave, part 16, round edh-h-36 (2026-11-10): the round's readings played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler. Each test names the rule it checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 109.4, 604.1, 702.18   "Basic lands each player controls have shroud as long as that player controls three or fewer lands."
 *   CR 702.22b, 611.2a        "Target creature loses all "bands with other" abilities until end of turn."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { act, advanceTo, find, legal, scenario } from '../../m3/scenario';
import { full, resolveAll, settle } from '../cmd3/helpers';

function mk(name: string, type: string, text: string, p?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const SHELL = mk('Test Shell', 'Enchantment', 'Basic lands each player controls have shroud as long as that player controls three or fewer lands.');
const WASTE = mk('Test Waste', 'Land', ''); // a nonbasic land
const plains = (n: number): string[] => Array<string>(n).fill('Plains');

describe('CR 109.4, 604.1: "Basic lands each player controls have shroud as long as that player controls three or fewer lands." (each player is judged on their own lands)', () => {
  const board = (mine: number, theirs: number, extra: string[] = []): GameState =>
    scenario([], { defs: [SHELL, WASTE], p1: { battlefield: ['Test Shell', ...plains(mine), ...extra] }, p2: { battlefield: plains(theirs) } });
  const shroud = (s: GameState, p: 'p1' | 'p2'): boolean[] =>
    s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId === 'Plains').map((id) => hasKeyword(getChars(s, id)!, 'shroud'));
  it('is full', () => expect(full(SHELL)).toBe(true));
  it('three lands: every basic land of that player has shroud', () => {
    expect(shroud(board(3, 3), 'p1')).toEqual([true, true, true]);
    expect(shroud(board(3, 3), 'p2')).toEqual([true, true, true]);
  });
  it('negative: four lands: none of that player\'s basic lands has shroud', () => {
    expect(shroud(board(4, 3), 'p1')).toEqual([false, false, false, false]);
  });
  it('each player is judged alone: four lands for one player leave the other\'s three with shroud', () => {
    const s = board(4, 3);
    expect(shroud(s, 'p2')).toEqual([true, true, true]);
    expect(shroud(board(2, 5), 'p1')).toEqual([true, true]);
    expect(shroud(board(2, 5), 'p2')).toEqual([false, false, false, false, false]);
  });
  it('all lands are counted, not only basic ones: two basic lands and two nonbasic lands is four, so no shroud', () => {
    expect(shroud(board(1, 0, ['Test Waste', 'Test Waste']), 'p1')).toEqual([true]);
    expect(shroud(board(2, 0, ['Test Waste', 'Test Waste']), 'p1')).toEqual([false, false]);
  });
  it('a nonbasic land never gets shroud', () => {
    const s = board(1, 0, ['Test Waste']);
    expect(hasKeyword(getChars(s, find(s, 'Test Waste', 'battlefield', 'p1'))!, 'shroud')).toBe(false);
  });
});

describe('CR 702.22b, 611.2a: "{T}: Target creature loses all "bands with other" abilities until end of turn."', () => {
  const BROWNIE = mk('Test Brownie', 'Creature — Ouphe', '{T}: Target creature loses all "bands with other" abilities until end of turn.', ['1', '1']);
  const HALL = mk('Test Band Hall', 'Land', 'Green legendary creatures you control have "bands with other legendary creatures."');
  const LEAD = compileCard({ name: 'Test Green Leader', layout: 'normal', mana_cost: '{1}', type_line: 'Legendary Creature — Test', oracle_text: 'Banding', power: '2', toughness: '2', colors: ['G'] } as OracleCard);
  const bands = (s: GameState): string[] => (getChars(s, find(s, 'Test Green Leader', 'battlefield', 'p2'))?.keywords ?? []).map((k) => k.keyword);
  const run = (turnEnds: boolean): GameState => {
    const s0 = scenario([], { defs: [BROWNIE, HALL, LEAD], p1: { battlefield: ['Test Brownie'] }, p2: { battlefield: ['Test Band Hall', 'Test Green Leader'] } });
    const la = legal(s0, 'p1', 'activate').find((a) => a.object === find(s0, 'Test Brownie', 'battlefield', 'p1'));
    expect(la).toBeDefined();
    const s = resolveAll(settle(act(s0, la!.action), { targets: [{ kind: 'object', id: find(s0, 'Test Green Leader', 'battlefield', 'p2') }] }), { targets: [{ kind: 'object', id: find(s0, 'Test Green Leader', 'battlefield', 'p2') }] });
    return turnEnds ? advanceTo(s, 2, 'upkeep') : s;
  };
  it('is full', () => expect(full(BROWNIE)).toBe(true));
  it('the creature loses its "bands with other" ability, but keeps banding itself and the rest', () => {
    const k = bands(run(false));
    expect(k).not.toContain('bands with other');
    expect(k).toContain('banding');
  });
  it('negative: it comes back when the turn ends', () => expect(bands(run(true))).toContain('bands with other'));
  it('negative: without the activation the creature has the ability', () => {
    const s0 = scenario([], { defs: [BROWNIE, HALL, LEAD], p1: { battlefield: ['Test Brownie'] }, p2: { battlefield: ['Test Band Hall', 'Test Green Leader'] } });
    expect(bands(s0)).toContain('bands with other');
  });
});
