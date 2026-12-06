/**
 * CR 508.8, 117.3d: with the default stops, the defending player who holds an instant is not stopped in the other player's declare attackers step when no
 * creature attacked (nothing there to answer); with an attack they still are.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_STOPS, type GameState } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

function toAttack(): GameState {
  let s: GameState = scenario(['Grizzly Bears', 'Mountain', 'Lightning Bolt'], {
    p1: { battlefield: ['Mountain', { name: 'Grizzly Bears', since: -1 }] },
    p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] },
  });
  for (const p of s.players) p.stops = { ...DEFAULT_STOPS };
  while (s.pending?.kind !== 'declareAttackers') s = pass(s);
  return s;
}

/** Every priority decision until the end step: [player, step]. */
function askedUntilEnd(s: GameState): string[] {
  const seen: string[] = [];
  for (let i = 0; i < 20 && s.turn.step !== 'end'; i++) {
    if (s.pending?.kind !== 'priority') break;
    seen.push(`${s.pending.player}:${s.turn.step}`);
    s = pass(s);
  }
  return seen;
}

describe("the defending player's stop in the declare attackers step", () => {
  it('is passed for them when nothing attacked', () => {
    const s = answer(toAttack(), { kind: 'declareAttackers', attacks: [] } as never);
    expect(askedUntilEnd(s)).not.toContain('p2:declareAttackers');
  });
  it('still stops them when a creature attacks', () => {
    let s = toAttack();
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Grizzly Bears', 'battlefield'), defender: 'p2' }] } as never);
    expect(askedUntilEnd(s)).toContain('p2:declareAttackers');
  });
});
