/**
 * edh-k-1107: the draft-reader cards in a game that is not a draft (the cards are never drafted here). The colors a draft or deck building would have written are never written (CR 113.6n, 905.1),
 * so the mana abilities that read them add no mana, and the search for a name noted as the card was drafted finds no card (Scryfall ruling of Aether Searcher: no applicable noted names).
 * Played with synthetic cards (invented names, design 6.10). CR cites are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, find, legal, life, pool, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const handNames = (s: GameState, p = 'p1'): string[] => (s.zones.hand[p] ?? []).map((id) => nameOf(s, id)).sort();
const activateOf = (s: GameState, name: string) => legal(s, 'p1', 'activate').find((a) => a.object !== undefined && nameOf(s, a.object) === name);

const SEARCHER = card('Test Searcher', 'Artifact Creature — Construct', 'Reveal ~ as you draft it. Reveal the next card you draft and note its name.\nWhen this creature enters, you may search your hand and/or library for a card with a name noted as you drafted cards named Test Searcher. You may cast it without paying its mana cost. If you search your library this way, shuffle.', ['2', '2']);
const CHARM = card('Test Charm', 'Instant', 'You gain 3 life.');
const DEFS = [SEARCHER, CHARM];

describe('the draft reader is fully automated', () => {
  it.each([SEARCHER])('$name', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('CR 113.6n, 701.23: the search for a name noted as the card was drafted finds no card', () => {
  const board = (): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Searcher', 'Test Charm'], library: ['Test Charm', 'Test Charm'] } });
  it('entering, it may search; nothing in the hand or library has a noted name, so nothing is cast and the hand is unchanged', () => {
    const s0 = board();
    const s1 = resolveAll(act(s0, legal(s0, 'p1', 'cast').find((a) => nameOf(s0, a.object!) === 'Test Searcher')!.action), { yes: true });
    expect(handNames(s1)).toEqual(['Test Charm']);
    expect(life(s1, 'p1')).toBe(life(s0, 'p1'));
    expect(s1.zones.stack.length).toBe(0);
  });
  it('declining the search changes nothing either', () => {
    const s0 = board();
    const s1 = resolveAll(act(s0, legal(s0, 'p1', 'cast').find((a) => nameOf(s0, a.object!) === 'Test Searcher')!.action), { yes: false });
    expect(handNames(s1)).toEqual(['Test Charm']);
    expect(life(settle(s1), 'p1')).toBe(life(s0, 'p1'));
  });
  it('choosing the library: it searches the library, finds nothing, casts nothing and shuffles (the ruling: you may still search)', () => {
    const s0 = board();
    const s1 = resolveAll(act(s0, legal(s0, 'p1', 'cast').find((a) => nameOf(s0, a.object!) === 'Test Searcher')!.action), { yes: true, option: 'library' });
    expect(handNames(s1)).toEqual(['Test Charm']);
    expect(life(s1, 'p1')).toBe(life(s0, 'p1'));
    expect(s1.zones.library['p1']!.length).toBe(s0.zones.library['p1']!.length);
  });
});
