/**
 * Round edh-j-120 (code edhj120): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 508.1a-b, 302.6, 603.2, 701.8a   "At the beginning of the end step, destroy all untapped creatures that didn't attack this turn, except for creatures that couldn't attack." (Season of the Witch;
 *                                      rulings 2013-09-20: a creature that was unable to attack, such as a summoning-sick one, is not destroyed even if it could attack by then)
 */
import { describe, expect, it } from 'vitest';
import { answer, pass, scenario } from '../../m3/scenario';
import { card, full } from '../r4-cost/support';
import type { GameState, ObjectId } from '../../../src/index';

describe('CR 508.1a-b, 302.6: "At the beginning of the end step, destroy all untapped creatures that didn\'t attack this turn, except for creatures that couldn\'t attack."', () => {
  const SEASON = card('Test Season', 'Enchantment', "At the beginning of your upkeep, sacrifice this enchantment unless you pay 2 life.\nAt the beginning of the end step, destroy all untapped creatures that didn't attack this turn, except for creatures that couldn't attack.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const WALL = card('Test Wall', 'Creature — Wall', 'Defender', '{0}', ['0', '4']);
  const defs = [SEASON, BEAR, WALL];
  const on = (s: GameState, name: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p);
  /** Play turn 1 (p1's) through its end step; `attack` names the creatures p1 attacks with (all that are declared). */
  const turnOne = (s0: GameState, attack: ObjectId[] = []): GameState => {
    let s = s0;
    for (let i = 0; i < 300 && s.turn.number === 1 && s.turn.step !== 'cleanup' && !s.result; i++) {
      const d = s.pending;
      if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: attack.map((attacker) => ({ attacker, defender: 'p2' })) } as never);
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return s;
  };
  const alive = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
  it('is full', () => expect(full(SEASON)).toBe(true));
  it('an untapped creature that could attack and did not is destroyed; one that attacked, a tapped one and the opponent\'s are not', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Season', 'Test Bear', 'Test Bear', { name: 'Test Bear', tapped: true }] }, p2: { battlefield: ['Test Bear'] } });
    const [idle, attacker, tapped] = on(s0, 'Test Bear', 'p1');
    const [theirs] = on(s0, 'Test Bear', 'p2');
    const s = turnOne(s0, [attacker!]);
    expect(alive(s, idle!)).toBe(false);
    expect(alive(s, attacker!)).toBe(true);
    expect(alive(s, tapped!)).toBe(true);
    expect(alive(s, theirs!)).toBe(true);
  });
  it('ruling 2013-09-20: a summoning-sick creature and a creature with defender could not attack and are not destroyed', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Season', { name: 'Test Bear', since: 1 }, 'Test Wall', 'Test Bear'] } });
    const sick = on(s0, 'Test Bear', 'p1').find((id) => s0.objects[id]!.controlledSinceTurn === 1)!;
    const wall = on(s0, 'Test Wall', 'p1')[0]!;
    const idle = on(s0, 'Test Bear', 'p1').find((id) => id !== sick)!;
    const s = turnOne(s0);
    expect(alive(s, sick)).toBe(true);
    expect(alive(s, wall)).toBe(true);
    expect(alive(s, idle)).toBe(false);
  });
});
