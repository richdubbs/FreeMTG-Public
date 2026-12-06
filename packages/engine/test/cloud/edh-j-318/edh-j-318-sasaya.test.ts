/**
 * Round edh-j-318: Sasaya, Orochi Ascendant // Sasaya's Essence played through the engine. The real flip card (fixtures): "Reveal your hand: If you have seven or more land cards in your hand, flip
 * Sasaya." and the flipped half's "Whenever a land you control is tapped for mana, add an additional one mana of any type that land produced for each other land you control with the same name as
 * it." Rulings (Scryfall, 2004-10-04 / 2009): the revealing is the cost; the land that is tapped is not counted among "other" lands; the extra mana is the type that land produced. CR cites from memory
 * unverified.
 */
import { describe, expect, it } from 'vitest';
import { getChars, legalActions, type GameState } from '../../../src/index';
import { act, find, scenario } from '../../m5/helpers';
import { resolveAll } from '../../m5/cr-examples/helpers';

const SASAYA = "Sasaya, Orochi Ascendant // Sasaya's Essence";
const ESSENCE = "Sasaya's Essence";
const revealAction = (s: GameState) => legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === find(s, SASAYA, 'battlefield'))!;

describe("Sasaya, Orochi Ascendant: \"Reveal your hand: If you have seven or more land cards in your hand, flip Sasaya.\" (CR 710.2, 402.3)", () => {
  const lands = (n: number): string[] => Array(n).fill('Forest') as string[];
  it('flips with seven land cards in hand, and keeps the hand', () => {
    const s0 = scenario(['Forest', SASAYA], { p1: { battlefield: [SASAYA], hand: lands(7) } });
    const s = resolveAll(act(s0, revealAction(s0).action));
    expect(s.objects[find(s, SASAYA, 'battlefield')]!.flipped).toBe(true);
    expect(getChars(s, find(s, SASAYA, 'battlefield')).name).toBe(ESSENCE);
    expect(s.zones.hand.p1).toHaveLength(7);
  });
  it('negative: six land cards (a seventh card that is not a land does not count) leave it unflipped', () => {
    const s0 = scenario(['Forest', 'Lightning Bolt', SASAYA], { p1: { battlefield: [SASAYA], hand: [...lands(6), 'Lightning Bolt'] } });
    const s = resolveAll(act(s0, revealAction(s0).action));
    expect(s.objects[find(s, SASAYA, 'battlefield')]!.flipped).toBe(false);
  });
});

describe("Sasaya's Essence: one additional mana for each other land you control with the same name as the tapped land (CR 106.3, 605.1b, 605.4a, 201.2)", () => {
  const tap = (s0: GameState, land: string, nth = 0): GameState => {
    const id = s0.zones.battlefield.filter((x) => s0.objects[x]!.controller === 'p1' && s0.defs[s0.objects[x]!.defId]!.name === land)[nth]!;
    const a = legalActions(s0, 'p1').find((x) => x.kind === 'activate' && x.object === id && x.isMana)!;
    return act(s0, a.action);
  };
  const flippedBoard = (bf: string[], opp: string[] = []): GameState => {
    const s = scenario(['Forest', 'Island', SASAYA], { p1: { battlefield: [SASAYA, ...bf] }, p2: { battlefield: opp } });
    s.objects[find(s, SASAYA, 'battlefield')]!.flipped = true;
    return s;
  };
  const pool = (s: GameState): string[] => s.players[0]!.manaPool.map((u) => u.type);
  it('three Forests: tapping one makes its mana plus two more (the two other Forests), all of the type the Forest produced', () => {
    const s = tap(flippedBoard(['Forest', 'Forest', 'Forest']), 'Forest');
    expect(pool(s)).toEqual(['G', 'G', 'G']);
  });
  it('negative: a single Forest and a different land: no additional mana', () => {
    const s = tap(flippedBoard(['Forest', 'Island']), 'Forest');
    expect(pool(s)).toEqual(['G']);
  });
  it('negative: an opponent\'s Forests are not counted', () => {
    const s = tap(flippedBoard(['Forest', 'Forest'], ['Forest', 'Forest']), 'Forest');
    expect(pool(s)).toEqual(['G', 'G']);
  });
  it('the Islands count by their own name: two Islands and two Forests tapped for an Island give two mana', () => {
    const s = tap(flippedBoard(['Island', 'Island', 'Forest', 'Forest']), 'Island');
    expect(pool(s)).toEqual(['U', 'U']);
  });
  it('negative: the unflipped Sasaya has no such ability', () => {
    const s0 = scenario(['Forest', SASAYA], { p1: { battlefield: [SASAYA, 'Forest', 'Forest'] } });
    expect(pool(tap(s0, 'Forest'))).toEqual(['G']);
  });
});
