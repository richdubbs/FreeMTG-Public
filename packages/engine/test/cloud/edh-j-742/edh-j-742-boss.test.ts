/**
 * Commander round edh-j-742: Steamflogger Boss played through the engine with synthetic cards (design 6.10).
 *
 *   CR 701.45a, 614.1a, 614.5   "If a Rigger you control would assemble a Contraption, it assembles two Contraptions instead." (Steamflogger Boss)
 * The build has no Contraption deck (CR 701.45a, unverified: written from memory), so an assembling does nothing but say so in the log; the tests count those lines.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, card, find, full, legal, resolveAll, scenario } from '../r3-cost/support';

const BOSS = card('Test Boss', 'Creature — Goblin Rigger', 'Other Riggers you control get +1/+0 and have haste.\nIf a Rigger you control would assemble a Contraption, it assembles two Contraptions instead.', '{3}{R}', ['2', '2'], ['R']);
const RIGGER = card('Test Rigger', 'Creature — Goblin Rigger', '{0}: Assemble a Contraption.', '{R}', ['1', '1'], ['R']);
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '{0}: Assemble a Contraption.', '{R}', ['1', '1'], ['R']);
const BOSS2 = card('Test Boss Two', 'Creature — Goblin Rigger', '{0}: Assemble a Contraption.\nIf a Rigger you control would assemble a Contraption, it assembles two Contraptions instead.', '{3}{R}', ['2', '2'], ['R']);
const defs = [BOSS, BOSS2, RIGGER, GOBLIN];
const lines = (s: GameState): number => s.log.filter((l) => /no Contraption is assembled/.test(l.text)).length;

function assembleWith(battlefield: string[], who: string): GameState {
  const s0 = scenario([], { defs, p1: { battlefield: battlefield.map((name) => ({ name, since: -1 }) as never) } });
  const a = legal(s0, 'p1', 'activate').find((x) => x.object === find(s0, who, 'battlefield', 'p1'))!;
  return resolveAll(act(s0, a.action));
}

describe('Steamflogger Boss', () => {
  it('is fully automated', () => expect(full(BOSS)).toBe(true));
  it('CR 614.1a: a Rigger you control assembling is replaced: it assembles two Contraptions', () => expect(lines(assembleWith(['Test Boss', 'Test Rigger'], 'Test Rigger'))).toBe(2));
  it('the Boss itself is a Rigger you control: its own assembling is doubled too', () => expect(lines(assembleWith(['Test Boss Two'], 'Test Boss Two'))).toBe(2));
  it('the negative case: without the Boss a Rigger assembles one Contraption', () => expect(lines(assembleWith(['Test Rigger'], 'Test Rigger'))).toBe(1));
  it('the negative case: a permanent that is not a Rigger assembles one Contraption even with the Boss', () => expect(lines(assembleWith(['Test Boss', 'Test Goblin'], 'Test Goblin'))).toBe(1));
});
