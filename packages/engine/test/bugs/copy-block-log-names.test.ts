/**
 * A copy blocking the creature it copies (Clone, Phantasmal Image, Spark Double, CR 707.2): both have the same name, so the blockers line of the log names
 * each with its controller ("Grizzly Bears (Bob's) blocks Grizzly Bears (Alice's)"); creatures of different names are named as before.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

function blockLine(attacker: string, blocker: string): string {
  let s: GameState = scenario([attacker, blocker], { p1: { battlefield: [attacker] }, p2: { battlefield: [blocker] } });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, attacker, 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
  s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, blocker, 'battlefield', 'p2'), attacker: find(s, attacker, 'battlefield', 'p1') }] } as DecisionAnswer);
  return s.log.map((l) => l.text).find((t) => / blocks: /.test(t)) ?? '';
}

describe('blockers line: creatures of one name are told apart', () => {
  it('CR 509.1, 707.2: the same name on both sides names each controller', () => {
    expect(blockLine('Grizzly Bears', 'Grizzly Bears')).toBe("Bob blocks: Grizzly Bears (Bob's) blocks Grizzly Bears (Alice's).");
  });
  it('different names stay as they were', () => {
    expect(blockLine('Grizzly Bears', 'Hill Giant')).toBe('Bob blocks: Hill Giant blocks Grizzly Bears.');
  });
});
