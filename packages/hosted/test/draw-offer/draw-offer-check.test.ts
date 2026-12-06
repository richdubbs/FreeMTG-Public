/**
 * A draw by loop (CR 733.4; engine core/draw-offer.ts): the hosted table lets a `proposeDraw` through to the engine only from
 * the player who holds priority, and an answer to the `drawOffer` decision only from the player asked.
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from '@openmtg/engine';
import { scenario } from '../../../engine/test/m3/scenario';
import { actionLegalityProblem, actionShapeProblem } from '../../src/table/check';

describe('a draw by loop: the hosted table\'s checks', () => {
  const s = scenario([]);

  it('the player with priority may propose; another player, a pending decision or a finished game may not', () => {
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(actionLegalityProblem(s, 'p1', { type: 'proposeDraw', player: 'p1' })).toBeNull();
    expect(actionLegalityProblem(s, 'p2', { type: 'proposeDraw', player: 'p2' })).toMatchObject({ code: 'stale' });
    expect(actionLegalityProblem(s, 'p2', { type: 'proposeDraw', player: 'p1' })).toMatchObject({ code: 'notYourPlayer' });
    const over = { ...s, result: { winner: 'p2', reason: 'test' } } as unknown as typeof s;
    expect(actionLegalityProblem(over, 'p1', { type: 'proposeDraw', player: 'p1' })).toMatchObject({ code: 'illegalAction' });
  });

  it('the asked player answers; the shape is the action\'s type and player only', () => {
    const asked = applyAction(s, { type: 'proposeDraw', player: 'p1' }).state;
    expect(asked.pending).toMatchObject({ kind: 'drawOffer', player: 'p2' });
    const ans = { type: 'answer' as const, player: 'p2', decisionId: asked.pending!.id, answer: { kind: 'drawOffer' as const, accept: true } };
    expect(actionLegalityProblem(asked, 'p2', ans)).toBeNull();
    expect(actionLegalityProblem(asked, 'p1', { ...ans, player: 'p1' })).toMatchObject({ code: 'stale' });
    expect(actionShapeProblem({ type: 'proposeDraw', player: 'p1' })).toBeNull();
    expect(actionShapeProblem({ type: 'proposeDraw', player: 'p1', extra: 1 })).toMatchObject({ code: 'badMessage' });
  });
});
