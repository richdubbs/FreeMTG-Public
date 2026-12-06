/**
 * Commander worker K=2, round edh-k-17: the round's card played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 118.12, 608.2c, 511.3, 615.1   "For each of those creatures, its controller may pay {1} or {2}. If that player doesn't, destroy that creature at end of combat. If that player pays only {1}, prevent all combat damage ..." (Winter's Chill)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, card, cast, find, full, obj, scenario } from '../r3-cost/support';
import { pass } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';

const CHILL = card('Test Cold Snap', 'Instant', 'Choose X target attacking creatures. For each of those creatures, its controller may pay {1} or {2}. If that player doesn\'t, destroy that creature at end of combat. If that player pays only {1}, prevent all combat damage that would be dealt to and dealt by that creature this combat.', '{X}');
const RAIDER = card('Test Raider', 'Creature — Human', '', '{0}', ['3', '3']);
const PLAINS = card('Test Plains', 'Basic Land — Plains', '');
const defs = [CHILL, RAIDER, PLAINS];
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const alive = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === name);

/** Alice attacks with the Raider and casts the spell for X = 1 on it, then answers the payment questions as `pays` (the amounts she agrees to pay, in the order asked). */
function play(pays: boolean[]): GameState {
  const s0 = scenario([], { p1: { hand: ['Test Cold Snap'], battlefield: ['Test Raider', 'Test Plains', 'Test Plains', 'Test Plains', 'Test Plains'] }, p2: { battlefield: [] }, defs } as never);
  const raider = find(s0, 'Test Raider', 'battlefield', 'p1');
  let s = declareAttackers(toDeclareAttackers(s0), [[raider]]);
  s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.turn.step === 'declareAttackers', 'declare attackers priority');
  s = cast(s, 'Test Cold Snap', { targets: [[obj(raider)]], x: [1] });
  const queue = [...pays];
  // pass priority, answering each "pay?" question from the queue, until the second main phase
  for (let i = 0; i < 200 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority'); i++) {
    if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: queue.shift() ?? false });
    else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = pass(s);
  }
  return passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'second main', 200);
}

describe('Winter\'s Chill: "its controller may pay {1} or {2}" (CR 118.12, 608.2c, 511.3, 615.1)', () => {
  it('is automated', () => expect(full(CHILL)).toBe(true));
  it('paying {2}: the creature lives and deals its combat damage', () => {
    const s = play([true]);
    expect(alive(s, 'Test Raider')).toBe(true);
    expect(life(s, 'p2')).toBe(17);
  });
  it('paying only {1}: the creature lives, but its combat damage is prevented', () => {
    const s = play([false, true]);
    expect(alive(s, 'Test Raider')).toBe(true);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: paying nothing: the creature still deals its combat damage, then is destroyed at end of combat', () => {
    const s = play([false, false]);
    expect(alive(s, 'Test Raider')).toBe(false);
    expect(life(s, 'p2')).toBe(17);
  });
});
