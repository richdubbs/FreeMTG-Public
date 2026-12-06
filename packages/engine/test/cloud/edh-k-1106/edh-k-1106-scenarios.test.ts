/**
 * edh-k-1106: the draft-reader cards in a game that is not a draft (the cards are never drafted here). The colors a draft or deck building would have written are never written (CR 113.6n, 905.1),
 * so the mana abilities that read them add no mana,.
 * Played with synthetic cards (invented names, design 6.10). CR cites are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, find, legal, pool, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;

const activateOf = (s: GameState, name: string) => legal(s, 'p1', 'activate').find((a) => a.object !== undefined && nameOf(s, a.object) === name);

const PALACE = card('Test Palace', 'Legendary Land', 'Reveal ~ as you draft it.\nThe player to your right chooses a color, you choose another color, then the player to your left chooses a third color.\n{T}: Add one mana of any color chosen as you drafted cards named Test Palace.');
const CHARM = card('Test Charm', 'Instant', 'You gain 3 life.');
const DEFS = [PALACE, CHARM];

describe('the draft readers are fully automated', () => {
  it.each([PALACE])('$name', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('CR 113.6n, 106.1: a mana ability that reads the colors a draft chose adds no mana in a game that is not a draft', () => {
  it('the land can be tapped (it is a mana ability) and adds nothing', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Palace'] } });
    const a = activateOf(s0, 'Test Palace');
    expect(a?.isMana).toBe(true);
    const s1 = act(s0, a!.action);
    expect(pool(s1, 'p1')).toBe('');
    expect(s1.objects[find(s1, 'Test Palace', 'battlefield')]!.tapped).toBe(true);
  });
  it('a basic land beside it still adds its own mana (the unwritten link does not touch other lands)', () => {
    const s0 = scenario(['Forest'], { defs: DEFS, p1: { battlefield: ['Test Palace', 'Forest'] } });
    const forest = legal(s0, 'p1', 'activate').find((a) => a.object !== undefined && nameOf(s0, a.object) === 'Forest')!;
    expect(pool(act(s0, forest.action), 'p1')).toBe('G');
  });
});

describe('CR 607.1: the reader needs the sentence that writes the link', () => {
  const MANA = '{T}: Add one mana of any color chosen as you drafted cards named ~.';
  it('the mana sentence alone is not fully automated (no sentence of the card writes the colors)', () => {
    expect(full(card('Test Lone', 'Land', MANA))).toBe(false);
  });
  it('a card that chooses a color some other way does not feed it either', () => {
    expect(full(card('Test Other', 'Land', 'As ~ enters, choose a color.\n' + MANA))).toBe(false);
  });
  it('a different card name in the sentence is refused', () => {
    expect(full(card('Test Palace', 'Legendary Land', 'Reveal ~ as you draft it.\nThe player to your right chooses a color, you choose another color, then the player to your left chooses a third color.\n{T}: Add one mana of any color chosen as you drafted cards named Island.'))).toBe(false);
  });
});

describe('CR 106.1, 605.3b: Paliano beside other lands', () => {
  it('it taps once and adds no mana; a basic land beside it adds its own', () => {
    const s0 = scenario(['Forest'], { defs: DEFS, p1: { battlefield: ['Test Palace', 'Forest'] } });
    const s1 = act(s0, activateOf(s0, 'Test Palace')!.action);
    expect(activateOf(s1, 'Test Palace')).toBeUndefined();
    expect(pool(s1, 'p1')).toBe('');
    const forest = legal(s1, 'p1', 'activate').find((a) => a.object !== undefined && nameOf(s1, a.object) === 'Forest')!;
    expect(pool(act(s1, forest.action), 'p1')).toBe('G');
  });
});
