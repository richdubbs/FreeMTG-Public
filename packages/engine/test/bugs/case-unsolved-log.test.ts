/**
 * A Case's "To solve" check at the beginning of its controller's end step (CR 720.3a): when the condition is not met, the log says the Case stays unsolved
 * and quotes the condition; once it is solved, later end steps log nothing about it.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { pass, scenario } from '../m3/scenario';

const CASE = 'Case of the Locked Hothouse';
function endOfTurn(s: GameState, turn: number): { s: GameState; lines: string[] } {
  const start = s.log.length;
  for (let i = 0; i < 80 && s.turn.number <= turn && !s.result; i++) s = pass(s);
  return { s, lines: s.log.slice(start).map((e) => e.text) };
}

describe('Case "To solve" log lines', () => {
  it('CR 720.3a: not met: "is not solved" with the condition', () => {
    const s = scenario([CASE, 'Forest'], { p1: { battlefield: [CASE, 'Forest', 'Forest', 'Forest'] } });
    const { lines } = endOfTurn(s, 1);
    expect(lines).toContain(`${CASE} is not solved: "You control seven or more lands" is not true at the beginning of the end step.`);
    expect(lines.some((l) => l.includes("doesn't trigger"))).toBe(false);
  });

  it('CR 720.3a: met: it becomes solved, and the next end step says nothing more about it', () => {
    let s = scenario([CASE, 'Forest'], { p1: { battlefield: [CASE, ...Array(7).fill('Forest')] } });
    let r = endOfTurn(s, 1);
    expect(r.lines).toContain(`${CASE} becomes solved.`);
    r = endOfTurn(r.s, 3);
    expect(r.lines.filter((l) => l.includes(CASE) && /solved|trigger/.test(l))).toEqual([]);
  });
});
