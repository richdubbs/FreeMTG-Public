/**
 * "Each of your teammates ..." (Imperial Mask) in a game without teams (CR 102.3, 810.2): nothing happens, and the log says why once, so the
 * resolution is not silent.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { card } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

const MASK = card('Test Mask', 'Enchantment', "When this enchantment enters, if it's not a token, each of your teammates creates a token that's a copy of this enchantment.\nYou have hexproof.", undefined, '{0}');

function resolveAll(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && (s.zones.stack.length > 0 || i < 2); i++) {
    const p = s.pending;
    if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}

describe('CR 102.3, 810.2: an instruction for "each of your teammates" with no teams', () => {
  it('four players: no token, and one log line says there are no teammates', () => {
    const s0 = mpScenario({ defs: [MASK], zones: { p1: { hand: ['Test Mask'] } } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mask', 'hand', 'p1') }));
    expect(s.zones.stack).toEqual([]);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token')).toBe(false);
    const lines = s.log.filter((l) => /has no teammates/.test(l.text));
    expect(lines.map((l) => l.text)).toEqual(['The ability of Test Mask resolves: Alice has no teammates: this is not a team game, so nothing happens for "each of your teammates".']);
    expect(lines[0]!.rules).toContain('CR 102.3');
  });
});
