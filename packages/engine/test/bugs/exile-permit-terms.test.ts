/**
 * The words of the board's notice of the exiled cards a player may play (`exiledPermitTerms`, CR 611.2a, 702.185a): an impulse draw "until the end of your
 * next turn" (Embrace the Unknown) says so, and "this turn" once that turn has come; a warped card may be cast, not played, for as long as it stays exiled,
 * from the turn after it was exiled (CR 702.185a); the opponent is told nothing.
 */
import { describe, expect, it } from 'vitest';
import { exiledPermitTerms, exiledPermittedFor, viewFor, type GameState } from '../../src/index';
import { act, answer, drive, find, lands, next, resolveTop, scenario } from '../m6/dfc/support';

const step = (s: GameState): GameState => (s.pending?.kind === 'order' ? answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) }) : next(s));
function until(s: GameState, done: (t: GameState) => boolean): GameState {
  let t = s;
  for (let i = 0; i < 400 && !done(t); i++) t = step(t);
  if (!done(t)) throw new Error('until: not reached');
  return t;
}
const mainOf = (s: GameState, player: 'p1' | 'p2'): GameState => until(s, (t) => t.turn.activePlayer === player && t.turn.step === 'main1' && t.pending?.kind === 'priority');
const terms = (s: GameState, id: string) => exiledPermitTerms(viewFor(s, 'p1'), 'p1', id);

describe('the notice says how long an exiled card may be played, and whether it is cast', () => {
  it('CR 611.2a: "until the end of your next turn" says so, then "this turn" on that turn', () => {
    let s = scenario(['Embrace the Unknown', 'Mountain', 'Shock'], { p1: { hand: ['Embrace the Unknown'], battlefield: lands('Mountain', 4), library: ['Shock', 'Shock', 'Shock'] }, p2: { battlefield: lands('Mountain', 1) } });
    s = resolveTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Embrace the Unknown', 'hand', 'p1') })));
    const ids = exiledPermittedFor(viewFor(s, 'p1'), 'p1');
    expect(ids).toHaveLength(2);
    expect(terms(s, ids[0]!)).toEqual({ verb: 'play', until: 'nextTurn', free: false });
    s = mainOf(s, 'p2');
    expect(terms(s, ids[0]!).until).toBe('nextTurn');
    s = mainOf(s, 'p1');
    expect(terms(s, ids[0]!).until).toBe('turn');
    expect(exiledPermittedFor(viewFor(s, 'p2'), 'p2')).toEqual([]);
  });
  it('CR 702.185a: a warped card is cast, for as long as it stays exiled, from the next turn on', () => {
    let s = scenario(['Red Tiger Mechan', 'Mountain'], { p1: { hand: ['Red Tiger Mechan'], battlefield: lands('Mountain', 4) }, p2: { battlefield: lands('Mountain', 1) } });
    s = resolveTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Red Tiger Mechan', 'hand', 'p1'), method: 'warp' })));
    s = resolveTop(until(s, (t) => t.turn.step === 'end' && t.pending?.kind === 'priority'));
    const card = s.zones.exile[0]!;
    expect(exiledPermittedFor(viewFor(s, 'p1'), 'p1')).toEqual([]); // not this turn
    s = mainOf(s, 'p2');
    expect(exiledPermittedFor(viewFor(s, 'p1'), 'p1')).toEqual([card]);
    expect(terms(s, card)).toEqual({ verb: 'cast', until: 'exiled', free: false });
  });
});
