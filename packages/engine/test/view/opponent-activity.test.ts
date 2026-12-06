/**
 * What another player sees of a decision: its stand-in (core/view.ts redactDecision) says what kind of decision it is when the kind is public
 * (a turn-based action such as declaring attackers or blockers, CR 508.1, 509.1) and nothing more: no options, no card. A decision that may come from
 * a hidden card, and every decision of a cast still in progress (CR 734.1), stay "to decide". `waitingActivity` reads the stand-in back for the screen.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, waitingActivity } from '../../src/index';
import { declareAttackers, find, scenario, toDeclareAttackers, toDeclareBlockers } from '../m4/helpers';
import { act } from '../m3/scenario';

const board = () => scenario(['Hill Giant', 'Grizzly Bears', 'Lightning Bolt', 'Mountain'], {
  p1: { battlefield: ['Hill Giant'] },
  p2: { battlefield: ['Grizzly Bears', 'Mountain'], hand: ['Lightning Bolt'] },
});

describe('the kind of the other player\'s decision', () => {
  it('declaring attackers and blockers is named to the other player, without the creatures or options (CR 508.1, 509.1)', () => {
    const s = toDeclareAttackers(board());
    const theirs = viewFor(s, 'p2').pending!;
    expect(theirs).toEqual({ kind: 'priority', id: s.pending!.id, player: 'p1', prompt: 'Waiting for the other player to declare attackers.' });
    expect(waitingActivity(theirs)).toBe('declare attackers');
    // the player's own decision is the real one; waitingActivity has nothing to say about it
    expect(viewFor(s, 'p1').pending!.kind).toBe('declareAttackers');
    expect(waitingActivity(viewFor(s, 'p1').pending)).toBeNull();

    const b = toDeclareBlockers(declareAttackers(s, [[find(s, 'Hill Giant', 'battlefield')]]));
    const seen = viewFor(b, 'p1').pending!;
    expect(seen.kind).toBe('priority');
    expect(waitingActivity(seen)).toBe('declare blockers');
    expect(JSON.stringify(seen)).not.toContain(find(b, 'Grizzly Bears', 'battlefield'));
  });

  it('priority is not an activity', () => {
    const s = board();
    const theirs = viewFor(s, 'p2').pending!;
    expect(theirs.prompt).toBe('Waiting for the other player: priority');
    expect(waitingActivity(theirs)).toBeNull();
  });

  it('a decision of a cast in progress stays "to decide" (CR 734.1: the cast can still be taken back)', () => {
    let s = act(board(), { type: 'pass', player: 'p1' }); // p2 has priority in p1's main phase
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    const r = applyAction(s, { type: 'cast', player: 'p2', card: find(s, 'Lightning Bolt', 'hand', 'p2') });
    expect(r.error).toBeUndefined();
    s = r.state;
    expect(s.pending!.kind).not.toBe('priority');
    const seen = viewFor(s, 'p1').pending!;
    expect(seen.prompt).toBe('Waiting for the other player to decide.');
    expect(waitingActivity(seen)).toBeNull();
  });

  it('a stand-in whose prompt names no known activity reads as none', () => {
    expect(waitingActivity({ kind: 'priority', id: 'd1', player: 'p1', prompt: 'Waiting for the other player to reveal Lightning Bolt.' } as never)).toBeNull();
    expect(waitingActivity(null)).toBeNull();
  });
});
