/**
 * Round edh-j-308: the behaviour it added, played through the engine with synthetic cards (invented names, design 6.10).
 *
 *   CR 113.6e, 601.2i, 702.85a  "This spell has cascade as long as there are four or more card types among cards in your graveyard." (Bloodbraid Marauder): the static functions
 *                               on the stack; the cascade trigger exists when the spell is cast with delirium, and not when it is not (the cites are from memory, unverified)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, find, put, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const MARAUDER = card('Test Delirious Raider', 'Creature — Human Berserker', "This creature can't block.\nThis spell has cascade as long as there are four or more card types among cards in your graveyard.", ['4','3'], '{R}');
const CREATURE = card('Test Gy Creature', 'Creature — Bear', '', ['1','1'], '{G}');
const SPELL = card('Test Gy Instant', 'Instant', 'You gain 1 life.', undefined, '{1}');
const ART = card('Test Gy Artifact', 'Artifact', '', undefined, '{1}');

const cascades = (s: GameState): number => s.zones.stack.filter((id) => s.objects[id]!.kind === 'ability').length;
const board = (gy: string[]): GameState => {
  const s = scenario(['Mountain'], { defs: [MARAUDER, CREATURE, SPELL, ART], p1: { hand: ['Test Delirious Raider'], battlefield: ['Mountain'] } });
  for (const n of gy) put(s, 'p1', 'graveyard', n);
  return s;
};
const cast = (s0: GameState): GameState => settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Delirious Raider', 'hand') }));

describe('CR 702.85a, 113.6e: "This spell has cascade as long as there are four or more card types among cards in your graveyard."', () => {
  it('the card is fully automated', () => {
    expect(full(MARAUDER), JSON.stringify(MARAUDER.automation)).toBe(true);
  });
  it('with four card types in your graveyard, casting it puts the spell and a cascade trigger on the stack', () => {
    const s = cast(board(['Test Gy Creature', 'Test Gy Instant', 'Test Gy Artifact', 'Mountain']));
    expect(s.zones.stack).toHaveLength(2);
    expect(cascades(s)).toBe(1);
  });
  it('negative: with three card types, only the spell is on the stack', () => {
    const s = cast(board(['Test Gy Creature', 'Test Gy Instant', 'Test Gy Artifact']));
    expect(s.zones.stack).toHaveLength(1);
    expect(cascades(s)).toBe(0);
  });
  it('negative: four card types in the OPPONENT\'s graveyard do not count', () => {
    const s0 = board([]);
    for (const n of ['Test Gy Creature', 'Test Gy Instant', 'Test Gy Artifact', 'Mountain']) put(s0, 'p2', 'graveyard', n);
    const s = cast(s0);
    expect(cascades(s)).toBe(0);
  });
  it('negative: on the battlefield it grants nothing; another spell you cast with four card types in your graveyard has no cascade', () => {
    const s0 = board(['Test Gy Creature', 'Test Gy Instant', 'Test Gy Artifact', 'Mountain']);
    put(s0, 'p1', 'battlefield', 'Test Delirious Raider');
    put(s0, 'p1', 'hand', 'Test Gy Instant');
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gy Instant', 'hand') }));
    expect(s.zones.stack).toHaveLength(1);
    expect(cascades(s)).toBe(0);
  });
});
