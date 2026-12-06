/**
 * Replacement worker, round edh-j-175: the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites not checked against the rules text in this session.
 *
 *   CR 115.1, 120.1, 400.7, 608.2b   "Test Vermin deals 2 damage to target opponent previously dealt damage by it." (Diseased Vermin)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, PlayerId } from '../../../src/index';
import { playerEverDealtDamageBySource } from '../../../src/rules/history';
import { act, activations, card, drive, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const pl = (id: PlayerId) => ({ kind: 'player', id }) as never;

describe('"~ deals N damage to target opponent previously dealt damage by it." (CR 115.1, 120.1, 400.7, 608.2b)', () => {
  const VERMIN = card('Test Vermin', 'Creature — Rat', '{T}: Test Vermin deals 1 damage to target player.\n{0}: Test Vermin deals 2 damage to target opponent previously dealt damage by it.', '{0}', ['1', '1']);
  const OTHER = card('Test Pinger', 'Creature — Rat', '{T}: Test Pinger deals 1 damage to target player.', '{0}', ['1', '1']);
  const defs = [VERMIN, OTHER];
  const start = () => scenario([], { p1: { battlefield: ['Test Vermin', 'Test Pinger'] }, p2: {}, defs });
  const ping = (s: GameState, name: string): GameState => resolveAll(drive(act(s, activations(s, name)[0]!.action), { targets: [[pl('p2')]] }));
  const second = (s: GameState) => activations(s, 'Test Vermin').filter((a) => !a.label.includes('{T}'));
  it('has no manual part', () => expect(full(VERMIN)).toBe(true));
  it('an opponent this creature has dealt damage to can be targeted: 1 damage, then 2 more', () => {
    let s = ping(start(), 'Test Vermin');
    expect(lifeOf(s, 'p2')).toBe(19);
    const a = second(s);
    expect(a.length).toBeGreaterThan(0);
    s = resolveAll(drive(act(s, a[0]!.action), { targets: [[pl('p2')]] }));
    expect(lifeOf(s, 'p2')).toBe(17);
  });
  it('the negative case: with no damage dealt by this creature there is no legal target (damage from another source does not count)', () => {
    let s = start();
    expect(second(s).length).toBe(0);
    s = ping(s, 'Test Pinger');
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(second(s).length).toBe(0);
  });
  it('the damage need not have been dealt this turn, but only by the same object (CR 400.7)', () => {
    const s = ping(start(), 'Test Vermin');
    const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Vermin')!;
    const entry = s.history.find((e) => e.ev === 'damage' && e.facts['source.id'] === id)!;
    s.turn.number += 3; // the entry is now from an earlier turn
    expect(entry.turn).not.toBe(s.turn.number);
    expect(playerEverDealtDamageBySource(s, 'p2', id)).toBe(true);
    expect(playerEverDealtDamageBySource(s, 'p1', id)).toBe(false);
    expect(playerEverDealtDamageBySource(s, 'p2', id + 1000)).toBe(false);
  });
});
