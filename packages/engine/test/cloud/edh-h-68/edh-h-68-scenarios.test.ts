/**
 * edh-h-68 (Commander group F, round edh-h-68): the round's engine piece played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Alice (p1) controls the permission. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 305.1, 601.3, 401.5, 603.12, 700.6   "Once each turn, you may play a historic land or cast a historic spell from the top of your library. When you do, create a Food token."
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type ObjectId } from '../../../src/index';
import { answer, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}), color_identity: [], keywords: [] } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

const DOCTOR = card('Test Doctor', 'Legendary Creature — Time Lord', 'You may look at the top card of your library any time.\nOnce each turn, you may play a historic land or cast a historic spell from the top of your library. When you do, create a Food token.', ['3', '3']);
const CAVE = card('Test Cave', 'Legendary Land', '');
const MOOR = card('Test Moor', 'Land', '');
const FORGE = card('Test Forge', 'Artifact Land', '');
const IDOL = card('Test Idol', 'Artifact', '');
const TOTEM = card('Test Totem', 'Legendary Enchantment', '');
const SAGA = card('Test Saga', 'Enchantment — Saga', '');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DOCTOR2 = card('Test Understudy', 'Creature — Time Lord', DOCTOR.faces[0]!.abilities.length > 0 ? 'You may look at the top card of your library any time.\nOnce each turn, you may play a historic land or cast a historic spell from the top of your library. When you do, create a Food token.' : '', ['3', '3']);
const DEFS = [DOCTOR2, DOCTOR, CAVE, MOOR, FORGE, IDOL, TOTEM, SAGA, BEAR];

const top = (s: GameState): ObjectId => s.zones.library.p1![0]!;
const food = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && JSON.stringify(s.objects[id]).includes('Food')).length;
const settle = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 60 && s.pending; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
};
const board = (library: string[]): GameState => scenario([], { defs: DEFS, p1: { battlefield: ['Test Doctor'], library } });
const play = (s: GameState): GameState => settle(applyAction(s, { type: 'playLand', player: 'p1', card: top(s) }).state as GameState);
const cast = (s: GameState): GameState => settle(applyAction(s, { type: 'cast', player: 'p1', card: top(s) }).state as GameState);
const canPlay = (s: GameState): boolean => applyAction(s, { type: 'playLand', player: 'p1', card: top(s) }).error === undefined;
const canCast = (s: GameState): boolean => applyAction(s, { type: 'cast', player: 'p1', card: top(s) }).error === undefined;

describe('CR 305.1, 601.3, 401.5, 603.12: "Once each turn, you may play a historic land or cast a historic spell from the top of your library. When you do, create a Food token."', () => {
  it('is full', () => expect(full(DOCTOR)).toBe(true));
  it('a legendary land on top is played; the permission\'s "When you do" makes a Food token', () => {
    const s = play(board(['Test Cave', 'Test Bear']));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Cave')).toBe(true);
    expect(food(s)).toBe(1);
  });
  it('an artifact land and a nonlegendary Saga are historic; a plain land is not (negative)', () => {
    expect(canPlay(board(['Test Forge']))).toBe(true);
    expect(canPlay(board(['Test Moor']))).toBe(false);
    expect(canCast(board(['Test Idol']))).toBe(true);
    expect(canCast(board(['Test Totem']))).toBe(true);
    expect(canCast(board(['Test Saga']))).toBe(true);
    expect(canCast(board(['Test Bear']))).toBe(false); // a creature that is not legendary or an artifact
  });
  it('a historic spell on top is cast and makes a Food token; a land played from the hand makes none (the permission is not used)', () => {
    const s = cast(board(['Test Idol', 'Test Bear']));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Idol')).toBe(true);
    expect(food(s)).toBe(1);
    const hand = scenario([], { defs: DEFS, p1: { battlefield: ['Test Doctor'], hand: ['Test Moor'] } });
    const id = hand.zones.hand.p1![0]!;
    const after = settle(applyAction(hand, { type: 'playLand', player: 'p1', card: id }).state as GameState);
    expect(food(after)).toBe(0);
    expect(top(after) !== undefined).toBe(true);
  });
  it('once each turn: after the land the next historic card on top can be neither played nor cast; the limit is one use for the land or the spell together', () => {
    const afterLand = play(board(['Test Cave', 'Test Idol', 'Test Forge']));
    expect(canCast(afterLand)).toBe(false);
    expect(canPlay(afterLand)).toBe(false);
    const afterSpell = cast(board(['Test Idol', 'Test Cave']));
    expect(canPlay(afterSpell)).toBe(false);
    expect(food(afterSpell)).toBe(1);
  });
  it('the land drop still counts (CR 305.2): after a land from the hand a historic land on top can\'t be played, but a historic spell can be cast and still makes a Food token', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Doctor'], hand: ['Test Moor'], library: ['Test Cave', 'Test Idol'] } });
    const afterHand = settle(applyAction(s0, { type: 'playLand', player: 'p1', card: s0.zones.hand.p1![0]! }).state as GameState);
    expect(canPlay(afterHand)).toBe(false);
    const s1 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Doctor'], hand: ['Test Moor'], library: ['Test Idol', 'Test Cave'] } });
    const s2 = settle(applyAction(s1, { type: 'playLand', player: 'p1', card: s1.zones.hand.p1![0]! }).state as GameState);
    expect(food(cast(s2))).toBe(1);
  });
  it('each Doctor is its own permission: two of them allow two uses in one turn, not three', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Doctor', 'Test Understudy'], library: ['Test Idol', 'Test Totem', 'Test Saga'] } });
    const s1 = cast(s0);
    const s2 = cast(s1);
    expect(food(s2)).toBe(2);
    expect(canCast(s2)).toBe(false);
  });
  it('negative: without the creature a historic land on top can\'t be played', () => {
    const s = scenario([], { defs: DEFS, p1: { library: ['Test Cave'] } });
    expect(canPlay(s)).toBe(false);
  });
});
