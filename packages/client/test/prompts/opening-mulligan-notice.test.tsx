/**
 * CR 103.5: a player who kept their hand before the computer decided never sees its mulligans on the mulligan screen. Through each player's first turn the
 * notice above the prompt says how many mulligans each other player took and how many cards they put on the bottom, never which cards.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGame, viewFor, type GameState } from '@openmtg/engine';
import { settle } from '../../../engine/test/cloud/cmd3/helpers';
import { RevealNotice, openingMulliganLines } from '../../src/game/RevealNotice';
import { smallConfig } from '../helpers';
import { drive } from './harness';

afterEach(() => {
  document.body.innerHTML = '';
});

/** Alice goes first and keeps; Bob takes two mulligans and puts cards on the bottom. Returns the state on turn 1 and the names of the cards Bob put back. */
function opening(): { s: GameState; bottom: string[] } {
  let s = createGame(smallConfig('audit-570'));
  s = drive(s, [{ kind: 'playFirst', player: 'p1' }]);
  s = drive(s, [{ kind: 'mulligan', keep: true }]);
  const bottom: string[] = [];
  for (let round = 1; round <= 2; round++) {
    s = drive(s, [{ kind: 'mulligan', keep: false }]);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2', min: round });
    const ids = s.zones.hand.p2!.slice(0, round);
    if (round === 2) bottom.push(...ids.map((id) => s.objects[id]!.defId)); // the first ones were shuffled back with the hand
    s = drive(s, [{ kind: 'chooseObjects', ids }]);
  }
  s = drive(s, [{ kind: 'mulligan', keep: true }]);
  for (let g = 0; g < 50 && s.turn.number < 1; g++) s = settle(s);
  return { s, bottom };
}

describe("CR 103.5: the other players' mulligans after the game begins", () => {
  it('shown to Alice on turn 1 with counts only; not to Bob about himself; gone after the first turns', () => {
    const { s, bottom } = opening();
    expect(s.turn.number).toBe(1);
    const line = 'Bob took 2 mulligans and put 2 cards on the bottom of their library.';
    expect(openingMulliganLines(viewFor(s, 'p1'))).toEqual([line]);
    expect(openingMulliganLines(viewFor(s, 'p2'))).toEqual([]);
    render(<RevealNotice view={viewFor(s, 'p1')} />);
    const notice = screen.getByRole('status', { name: 'Opening hands' }).textContent!;
    expect(notice).toContain(line);
    for (const name of bottom) expect(notice).not.toContain(name);
    const v = viewFor(s, 'p1');
    expect(openingMulliganLines({ ...v, turn: { ...v.turn, number: 3 } })).toEqual([]);
  });

  it('a free first mulligan (multiplayer, Brawl) puts nothing back and says so', () => {
    const { s } = opening();
    const v = viewFor(s, 'p1');
    const brawl = { ...v, options: { ...v.options, commander: { ...(v.options.commander ?? {}), freeMulligan: true } } } as typeof v;
    expect(openingMulliganLines(brawl)).toEqual(['Bob took 2 mulligans (the first one free) and put 1 card on the bottom of their library.']);
  });
});
