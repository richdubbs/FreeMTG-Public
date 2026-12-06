/**
 * Round edh-j-359 (code edhj359): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 400.11b, 601.2, 118.9a, 608.2g   "Cast any number of Eldrazi spells from among cards you own outside the game without paying their mana costs." (Spawnsire of Ulamog)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, card, cast, find, full, passBoth, resolveAll, scenario } from '../r4-cost/support';

const WISH = card('Test Outside Casting', 'Sorcery', 'Cast any number of Eldrazi spells from among cards you own outside the game without paying their mana costs.', '{0}');
const ELD_A = card('Test Eldrazi Hulk', 'Creature — Eldrazi', '', '{9}', ['6', '6']);
const ELD_B = card('Test Eldrazi Drone', 'Creature — Eldrazi', '', '{7}', ['3', '3']);
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
const ELD_LAND = card('Test Eldrazi Waste', 'Land — Eldrazi', '');
const DEFS = [WISH, ELD_A, ELD_B, BEAR, ELD_LAND];
const board = (outside: Record<string, string[]>): GameState => ({ ...scenario([], { defs: DEFS, p1: { hand: ['Test Outside Casting'] } }), outside });
const onBf = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name).length;
const optionLabels = (s: GameState): string[] => (s.pending as { options: { label: string }[] }).options.map((o) => o.label);

const ALL = ['Test Eldrazi Hulk', 'Test Eldrazi Drone', 'Test Plain Bear', 'Test Eldrazi Waste'];
/** Cast the spell and let it resolve up to its first decision about the outside cards. */
const toOffer = (outside: Record<string, string[]>): GameState => {
  let s = cast(board(outside), 'Test Outside Casting');
  for (let i = 0; i < 4 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = passBoth(s);
  return s;
};

describe('CR 400.11b, 601.2, 118.9a, 608.2g: cast any number of spells from outside the game without paying their mana costs', () => {
  it('is automated', () => expect(full(WISH)).toBe(true));
  it('the caster casts two Eldrazi spells without paying; they resolve onto the battlefield and the other cards stay outside the game', () => {
    const s = resolveAll(cast(board({ p1: ALL }), 'Test Outside Casting'), { options: [['card:Test Eldrazi Hulk'], ['card:Test Eldrazi Drone'], []] });
    expect(onBf(s, 'Test Eldrazi Hulk')).toBe(1);
    expect(onBf(s, 'Test Eldrazi Drone')).toBe(1);
    expect(s.outside!['p1']).toEqual(['Test Plain Bear', 'Test Eldrazi Waste']);
  });
  it('the offer lists only Eldrazi spells (not the Bear, not an Eldrazi land card that is no spell), and a chosen card leaves the offer', () => {
    let s = toOffer({ p1: ALL });
    expect(s.pending?.kind).toBe('chooseOption');
    expect(optionLabels(s)).toEqual(['Test Eldrazi Hulk', 'Test Eldrazi Drone']);
    s = answer(s, { kind: 'chooseOption', ids: ['card:Test Eldrazi Hulk'] });
    expect(s.pending?.kind).toBe('chooseOption');
    expect(optionLabels(s)).toEqual(['Test Eldrazi Drone']);
  });
  it('negative: choosing none casts nothing and every card stays outside the game', () => {
    const s = resolveAll(cast(board({ p1: ['Test Eldrazi Hulk'] }), 'Test Outside Casting'), { options: [[]] });
    expect(onBf(s, 'Test Eldrazi Hulk')).toBe(0);
    expect(s.outside!['p1']).toEqual(['Test Eldrazi Hulk']);
  });
  it('negative: cards the opponent owns outside the game are not cast', () => {
    const s = resolveAll(cast(board({ p2: ['Test Eldrazi Hulk'] }), 'Test Outside Casting'), { options: [['card:Test Eldrazi Hulk']] });
    expect(onBf(s, 'Test Eldrazi Hulk')).toBe(0);
    expect(s.outside!['p2']).toEqual(['Test Eldrazi Hulk']);
  });
  it('negative: with no sideboard nothing happens', () => {
    const s = resolveAll(cast(scenario([], { defs: DEFS, p1: { hand: ['Test Outside Casting'] } }), 'Test Outside Casting'));
    expect(s.pending?.kind).toBe('priority');
    expect(find(s, 'Test Outside Casting', 'graveyard', 'p1')).toBeDefined();
  });
});
