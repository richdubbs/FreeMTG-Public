/**
 * edh-j-346 (Commander replacement worker): the round's readings played through applyAction with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites from memory, unverified.
 *
 *   CR 406.1, 701.24a, 608.2d, 406.3, 400.7, 603.7   "At the beginning of each player's upkeep, that player exiles a card at random from their hand. The player may play that card this turn.
 *                                                     At the beginning of the next end step, if the player hasn't played the card, they put it into their graveyard." (Elkin Lair)
 */
import { describe, expect, it } from 'vitest';
import { automated, card, castable, castFrom, drain, exiled, scenario } from '../edh-next-73/support';
import { advanceTo, zoneNames } from '../../m3/scenario';
import type { GameState } from '../../../src/index';

const LAIR = card('Test Random Vault', 'World Enchantment', "At the beginning of each player's upkeep, that player exiles a card at random from their hand. The player may play that card this turn. At the beginning of the next end step, if the player hasn't played the card, they put it into their graveyard.");
const SPELL = card('Test Quick Spell', 'Instant', 'You gain 1 life.');
const OTHER = card('Test Other Spell', 'Instant', 'You gain 2 life.');
const DEFS = [LAIR, SPELL, OTHER];

const board = (p1: string[], p2: string[]): GameState => scenario([], { defs: DEFS, p1: { battlefield: ['Test Random Vault'], hand: p1 }, p2: { hand: p2 } });
const toUpkeep = (s: GameState): GameState => drain(advanceTo(s, 2, 'upkeep'));

describe('CR 406.1, 701.24a, 608.2d: "that player exiles a card at random from their hand" at each player\'s upkeep', () => {
  it('is automated', () => { expect(automated(LAIR)).toBe(true); });
  it('the player whose upkeep it is exiles their own card; the other player\'s hand is untouched', () => {
    const s = toUpkeep(board(['Test Other Spell'], ['Test Quick Spell']));
    expect(exiled(s, 'Test Quick Spell')).toHaveLength(1);
    expect(zoneNames(s, 'hand', 'p2')).toEqual([]);
    expect(zoneNames(s, 'hand', 'p1')).toEqual(['Test Other Spell']);
  });
  it('the exiling player may play that card this turn (CR 406.3): it is castable by them, not by the other player', () => {
    const s = toUpkeep(board([], ['Test Quick Spell']));
    const id = exiled(s, 'Test Quick Spell')[0]!;
    expect(castable(s, 'p2')).toContain(id);
    expect(castable(s, 'p1')).not.toContain(id);
  });
  it('negative: a card that was not played is put into its owner\'s graveyard at the beginning of the next end step', () => {
    let s = toUpkeep(board([], ['Test Quick Spell']));
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual([]);
    s = drain(advanceTo(s, 2, 'end'));
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Quick Spell']);
    expect(exiled(s, 'Test Quick Spell')).toHaveLength(0);
  });
  it('a card that was played is not put into the graveyard again at the end step', () => {
    let s = toUpkeep(board([], ['Test Quick Spell']));
    s = castFrom(s, exiled(s, 'Test Quick Spell')[0]!, {}, 'p2');
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Quick Spell']); // the instant resolved into the graveyard by itself
    s = drain(advanceTo(s, 2, 'end'));
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Quick Spell']); // still one copy: the end-step trigger found nothing in exile
    expect(exiled(s, 'Test Quick Spell')).toHaveLength(0);
  });
  it('an empty hand exiles nothing and nothing happens at the end step', () => {
    let s = toUpkeep(board([], []));
    s = drain(advanceTo(s, 2, 'end'));
    expect(s.zones.exile).toHaveLength(0);
  });
  it('with two cards in hand only one is exiled', () => {
    const s = toUpkeep(board([], ['Test Quick Spell', 'Test Other Spell']));
    expect(s.zones.exile).toHaveLength(1);
    expect(zoneNames(s, 'hand', 'p2')).toHaveLength(1);
  });
});
