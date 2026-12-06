/**
 * Commander EDHREC top 30,000, round edh-j-24: the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory (unverified).
 *
 *   CR 614.1a, 614.10, 506.3, 508.1b   "If you would draw a card during your draw step, instead you may skip that draw. If you do, until your next turn, you can't be attacked except by creatures with flying and/or islandwalk." (Island Sanctuary)
 */
import { describe, expect, it } from 'vitest';
import { attackDenial, getChars, type GameState } from '../../../src/index';
import { advanceTo, scenario as scn } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

describe('Island Sanctuary: skip your draw, then only fliers and islandwalkers may attack you', () => {
  const SANCT = card('Test Calm Haven', 'Enchantment', 'If you would draw a card during your draw step, instead you may skip that draw. If you do, until your next turn, you can\'t be attacked except by creatures with flying and/or islandwalk.');
  const BEAR = card('Test Ground Bear', 'Creature — Bear', '', ['2', '2']);
  const BIRD = card('Test Sky Bird', 'Creature — Bird', 'Flying', ['1', '1']);
  const WALKER = card('Test Isle Walker', 'Creature — Merfolk', 'Islandwalk', ['1', '1']);
  const game = (): GameState => scn(['Island'], { defs: [SANCT, BEAR, BIRD, WALKER], p1: { battlefield: ['Test Calm Haven'] }, p2: { battlefield: ['Test Ground Bear', 'Test Sky Bird', 'Test Isle Walker'] } });
  const handSize = (s: GameState, p: string): number => s.zones.hand[p]!.length;
  const toDraw = (s0: GameState, yes: boolean): GameState => {
    let s = advanceTo(s0, 3, 'draw');
    for (let g = 0; g < 10 && s.pending && s.pending.kind !== 'priority'; g++) s = settle(s, { yes });
    return s;
  };
  const canAttack = (s: GameState, name: string): boolean => {
    const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === name)!;
    return attackDenial(s, s.objects[id]!, getChars(s, id), ['p1']) === null;
  };
  it('is full', () => expect(full(SANCT)).toBe(true));
  it('skipping: no card is drawn and, on the opponent\'s turn, only the flier and the islandwalker may attack', () => {
    const s0 = game();
    const before = handSize(s0, 'p1');
    const s = toDraw(s0, true);
    const t = advanceTo(s, 4, 'beginCombat');
    expect(handSize(s, 'p1')).toBe(before); // no draw (turn 1 had none for the first player)
    expect(canAttack(t, 'Test Sky Bird')).toBe(true);
    expect(canAttack(t, 'Test Isle Walker')).toBe(true);
    expect(canAttack(t, 'Test Ground Bear')).toBe(false);
  });
  it('negative: declining draws the card and keeps every attacker legal', () => {
    const s0 = game();
    const before = handSize(s0, 'p1');
    const s = toDraw(s0, false);
    const t = advanceTo(s, 4, 'beginCombat');
    expect(handSize(s, 'p1')).toBe(before + 1);
    expect(canAttack(t, 'Test Ground Bear')).toBe(true);
  });
});
