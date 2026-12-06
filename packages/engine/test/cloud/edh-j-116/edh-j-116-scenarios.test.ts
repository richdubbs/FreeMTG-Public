/**
 * Round edh-j-116 (Commander group B/D, part 116): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Alice (p1) is the active player of turn 1, Bob (p2) the opponent. CR cites from memory, unverified.
 *
 *   CR 611.2a, 613.1d-f, 613.4b, 205.1b, 105.3   "Until end of turn, up to two target creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to
 *                                                their other colors and types." (Phantasmal Form)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, pass } from '../../m3/scenario';
import { card, cast, drive, find, full, obj, resolveAll, scenario } from '../r5-cost/support';

const ptOf = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const kw = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword));
function toStep(s0: GameState, turn: number, step: GameState['turn']['step']): GameState {
  let s = s0;
  for (let g = 0; g < 600 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority'); g++) {
    const d = s.pending;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d !== null && d.kind !== 'priority') s = drive(s);
    else s = pass(s);
  }
  return s;
}

describe('CR 611.2a, 613.1d-f, 613.4b, 205.1b: "Until end of turn, up to two target creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to their other colors and types." (Phantasmal Form)', () => {
  const FORM = card('Test Mirage', 'Instant', 'Until end of turn, up to two target creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to their other colors and types.\nDraw a card.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'], ['G']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', 'Trample', '{0}', ['5', '5'], ['R']);
  const IMP = card('Test Imp', 'Creature — Imp', '', '{0}', ['1', '1'], ['B']);
  const start = () => scenario([], { defs: [FORM, BEAR, OGRE, IMP], p1: { hand: ['Test Mirage'], battlefield: ['Test Bear'], library: ['Test Imp', 'Test Imp'] }, p2: { battlefield: ['Test Ogre', 'Test Imp'] } });
  const colors = (s: GameState, id: ObjectId): string[] => [...getChars(s, id)!.colors].sort();
  it('is fully automated', () => expect(full(FORM)).toBe(true));
  it('two targets (a creature of each player) have base 3/3 (the 5/5 shrinks, the 2/2 grows), fly, and are blue Illusions besides their own colors and types; the third creature is untouched; the card is drawn', () => {
    const s0 = start();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const imp = find(s0, 'Test Imp', 'battlefield', 'p2');
    const handBefore = s0.zones.hand.p1!.length;
    const s = resolveAll(cast(s0, 'Test Mirage', { targets: [[obj(bear), obj(ogre)]] }));
    expect(ptOf(s, bear)).toEqual([3, 3]);
    expect(ptOf(s, ogre)).toEqual([3, 3]);
    expect(kw(s, bear)).toContain('flying');
    expect(kw(s, ogre)).toEqual(expect.arrayContaining(['flying', 'trample']));
    expect(colors(s, bear)).toEqual(['G', 'U']);
    expect(colors(s, ogre)).toEqual(['R', 'U']);
    expect(getChars(s, bear)!.subtypes).toEqual(expect.arrayContaining(['Bear', 'Illusion']));
    expect(getChars(s, ogre)!.subtypes).toEqual(expect.arrayContaining(['Ogre', 'Illusion']));
    expect(getChars(s, ogre)!.types).toEqual(['Creature']);
    expect(ptOf(s, imp)).toEqual([1, 1]);
    expect(kw(s, imp)).not.toContain('flying');
    expect(colors(s, imp)).toEqual(['B']);
    expect(getChars(s, imp)!.subtypes).not.toContain('Illusion');
    expect(s.zones.hand.p1!.length).toBe(handBefore - 1 + 1); // the spell left the hand, one card drawn
  });
  it('negative: one target is allowed ("up to two"), no target at all still draws; nothing lasts past the end of the turn', () => {
    const s0 = start();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Mirage', { targets: [[obj(bear)]] }));
    expect(ptOf(s, bear)).toEqual([3, 3]);
    expect(ptOf(s, ogre)).toEqual([5, 5]);
    expect(kw(s, ogre)).not.toContain('flying');
    s = toStep(s, 2, 'main1'); // the next turn: the effect ended with this turn
    expect(ptOf(s, bear)).toEqual([2, 2]);
    expect(kw(s, bear)).not.toContain('flying');
    expect(colors(s, bear)).toEqual(['G']);
    expect(getChars(s, bear)!.subtypes).not.toContain('Illusion');
    const none = resolveAll(cast(start(), 'Test Mirage', { targets: [[]] }));
    expect(none.zones.hand.p1!.length).toBe(start().zones.hand.p1!.length - 1 + 1);
  });
});
