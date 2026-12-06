/**
 * CR 117.3b, 117.3c, 117.4 (cites from memory, unverified): with the default (not Full control) stops, after the opponent casts a spell in the active
 * player's declare attackers step, the active player gets priority, and the game does not pass it for them while they can cast a spell in response.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_STOPS, legalActions, type GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';
import { drive, target } from '../m5/cr-examples/helpers';

describe("default stops: an answer to the opponent's removal in the active player's declare attackers step", () => {
  it("the active player gets priority over the opponent's Lightning Bolt and it waits", () => {
    let s: GameState = scenario(['Grizzly Bears', 'Mountain', 'Lightning Bolt'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', { name: 'Grizzly Bears', since: -1 }] },
      p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] },
    });
    while (s.pending?.kind !== 'declareAttackers') s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Grizzly Bears', 'battlefield'), defender: 'p2' }] } as never);
    for (const p of s.players) p.stops = { ...DEFAULT_STOPS };
    if (s.pending?.player === 'p1') s = pass(s); // p1's priority in declare attackers (a stop or not)
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    const bolt = legalActions(s, 'p2').find((a) => a.label.startsWith('Cast Lightning Bolt'))!.action;
    s = drive(act(s, bolt), [target(find(s, 'Grizzly Bears', 'battlefield'))]);
    expect(s.zones.stack).toHaveLength(1);
    expect(s.turn.step).toBe('declareAttackers');
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(legalActions(s, 'p1').some((a) => a.label.startsWith('Cast Lightning Bolt'))).toBe(true);
  });
});
