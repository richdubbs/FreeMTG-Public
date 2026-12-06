/**
 * Hauntwoods Shrieker's wording, "Reveal target face-down permanent. If it's a creature card, you may turn it face up." (CR 701.20a, 708.5): revealing shows the
 * card to every player, so the log names it to both players ("a face-down card (Hill Giant)"), and the permanent stays face down unless it is turned up.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { act, drive, find, logFor, putFaceDown, resolveTop, scenario, synthetic } from '../m6/face-down/support';

const PEEK = synthetic('Test Peek', 'Instant', '{0}', "Reveal target face-down permanent. If it's a creature card, you may turn it face up.");

function peekAt(card: string): { s: GameState; id: string } {
  let s = scenario([card], { p1: { hand: ['Test Peek'] }, defs: [PEEK] });
  let id = '';
  [s, id] = putFaceDown(s, 'p2', card, { by: 'manifest', profile: 'plain' });
  s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Peek', 'hand') }), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id }] } as DecisionAnswer]);
  return { s: resolveTop(s), id };
}

describe('revealing a face-down permanent', () => {
  it('CR 701.20a: a noncreature card is named to both players and stays face down', () => {
    const { s, id } = peekAt('Lightning Bolt');
    for (const p of ['p1', 'p2']) expect(logFor(s, p)).toContain('Test Peek resolves: Alice reveals a face-down card (Lightning Bolt).');
    expect(s.objects[id]!.faceDown).toBe(true);
  });
  it('CR 701.20a, 708.5: a creature card is named too, and its turning face up is asked', () => {
    const { s } = peekAt('Hill Giant');
    expect(logFor(s, 'p2')).toContain('Alice reveals a face-down card (Hill Giant).');
    expect(s.pending).toMatchObject({ player: 'p1' });
  });
});
