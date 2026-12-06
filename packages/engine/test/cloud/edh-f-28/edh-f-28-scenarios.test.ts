/**
 * Commander group F, round edh-f-28: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with its negative cases.
 *
 *   CR 122.1, 608.2c, 118.12   "remove all delay counters from ~. For each delay counter removed this way, you lose 1 life unless you pay {1}{W}." (Delaying Shield): one payment or
 *                              one life for EACH counter removed, each decided on its own.
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { advanceTo, answer, life, pass, scenario } from '../../m3/scenario';
import { card, counters, full, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;
const tappedLands = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Plains' && s.objects[id]!.tapped).length;

describe('CR 122.1, 608.2c, 118.12: "For each delay counter removed this way, you lose 1 life unless you pay {1}{W}." (Delaying Shield)', () => {
  const WARD = card('Test Slow Ward', 'Enchantment', 'At the beginning of your upkeep, remove all doom counters from Test Slow Ward. For each doom counter removed this way, you lose 1 life unless you pay {1}{W}.');
  const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  it('is full', () => expect(full(WARD), JSON.stringify(WARD.automation)).toBe(true));
  /** Run p1's upkeep of turn 3; `pays` answers each "pay?" in turn (missing answers decline). */
  const upkeep = (n: number, lands: number, pays: boolean[]): GameState => {
    let s = advanceTo(scenario([], { defs: [WARD, PLAINS], p1: { battlefield: [{ name: 'Test Slow Ward', counters: n > 0 ? { doom: n } : {} }, ...Array(lands).fill('Plains')] } }), 3, 'upkeep');
    const queue = [...pays];
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: queue.shift() ?? false });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); // (review) answered here: settle() would also answer the next "pay?" by itself
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    return s;
  };
  it('three counters, paying for two of them: {1}{W} twice (four lands tapped), one life lost; the counters are gone', () => {
    const s = upkeep(3, 4, [true, true, false]);
    expect(counters(s, on(s, 'Test Slow Ward'), 'doom')).toBe(0);
    expect(tappedLands(s)).toBe(4);
    expect(life(s, 'p1')).toBe(19);
  });
  it('declining every payment: one life for each counter', () => {
    const s = upkeep(3, 4, []);
    expect(tappedLands(s)).toBe(0);
    expect(life(s, 'p1')).toBe(17);
  });
  it('paying for each: no life lost', () => {
    const s = upkeep(2, 4, [true, true]);
    expect(tappedLands(s)).toBe(4);
    expect(life(s, 'p1')).toBe(20);
  });
  it('review: declining after paying, with mana left: each counter is decided on its own (no, yes, no with six lands: two lands tapped, two life lost)', () => {
    const s = upkeep(3, 6, [false, true, false]);
    expect(tappedLands(s)).toBe(2);
    expect(life(s, 'p1')).toBe(18);
  });
  it('negative: no counters, nothing to pay and no life lost', () => {
    const s = upkeep(0, 4, [true]);
    expect(tappedLands(s)).toBe(0);
    expect(life(s, 'p1')).toBe(20);
  });
});
