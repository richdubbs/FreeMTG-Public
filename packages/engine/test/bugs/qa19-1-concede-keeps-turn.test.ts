/**
 * A two-player concession while an action waits for a decision (CR 104.3a: the player leaves the game at once, which ends it): what that action already
 * did stays on the board and in the log (a spell that resolved, the step the game moved on to); the other player wins.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, legalActions } from '../../src/index';
import { find, scenario } from '../m4/helpers';

const auto = { ownTurn: [], opponentTurn: [], fullControl: false };

describe('a two-player concession at an open question keeps the turn so far', () => {
  it('a creature spell that resolved in the pass stays on the battlefield; the log keeps its lines', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Hill Giant'] } });
    for (const p of ['p1', 'p2']) s = applyAction(s, { type: 'setStops', player: p, stops: auto }).state;
    s = applyAction(s, legalActions(s, 'p1').find((a) => a.kind === 'cast')!.action).state;
    while (s.pending?.kind === 'payCost') s = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } }).state;
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = applyAction(s, { type: 'pass', player: s.pending.player }).state;
    expect(s.pending?.kind).toBe('declareAttackers');
    expect(s.suspended).not.toBeNull();
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const lines = s.log.length;
    const c = applyAction(s, { type: 'concede', player: 'p2' });
    expect(c.error).toBeUndefined();
    const t = c.state;
    expect(t.result).toMatchObject({ winner: 'p1' });
    expect(t.zones.battlefield).toContain(bears);
    expect(t.turn.step).toBe(s.turn.step);
    expect(t.log.length).toBeGreaterThan(lines);
    expect(t.log.slice(0, lines)).toEqual(s.log);
    expect(t.pending).toBeNull();
    expect(t.suspended).toBeNull();
  });
});

describe('a concession during a cast (a decision of the action itself) abandons that action', () => {
  it('the spell waiting for its targets is not left on the stack, and the opponent never sees it (CR 601.2i, 400.2)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = applyAction(s, legalActions(s, 'p1').find((a) => a.kind === 'cast')!.action).state;
    expect(s.pending?.cancellable).toBe(true);
    expect(find(s, 'Lightning Bolt', 'stack')).toBeTruthy();
    const t = applyAction(s, { type: 'concede', player: 'p2' }).state;
    expect(t.result).toMatchObject({ winner: 'p1' });
    expect(t.zones.stack).toEqual([]);
    expect(find(t, 'Lightning Bolt', 'hand')).toBeTruthy(); // as before the cast (CR 400.7: a new object)
  });
});
