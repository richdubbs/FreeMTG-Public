/**
 * What a planeswalker's ultimate leaves behind for the players, read from the real engine with the real Oracle text: turns and untap steps a player will
 * skip (CR 614.10: Ral Zarek, Guest Lecturer, Dovin, Architect of Law), a turn another player will control (CR 724.1: Sorin Markov), and permanents that
 * can't phase in (Teferi, Timeless Voyager). Each is shown to both players until it happens.
 */
import { render, screen } from '@testing-library/react';
import { viewFor, type DecisionAnswer, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers, playerSkipMarkers, playerTurnMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, passBoth, scenario } from '../../../engine/test/m3/scenario';

/** p1 activates `name`'s ability whose label contains `cost`, targets p2, and the ability resolves. */
function ultimate(name: string, loyalty: number, cost: string): GameState {
  let s = scenario([name, 'Grizzly Bears'], { p1: { battlefield: [{ name, counters: { loyalty } }] }, p2: { battlefield: ['Grizzly Bears'] } });
  const a = legal(s, 'p1').find((x) => x.label.startsWith(`${name}: ${cost}:`))!;
  s = act(s, a.action);
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
  return passBoth(s);
}
const texts = (s: GameState, viewer: 'p1' | 'p2', player: 'p1' | 'p2') => playerTurnMarkers(viewFor(s, viewer), player).map((m) => m.text);
const skips = (s: GameState, viewer: 'p1' | 'p2', player: 'p1' | 'p2') => playerSkipMarkers(viewFor(s, viewer), player).map((m) => m.text);

describe('lasting results of planeswalker ultimates', () => {
  it('Ral Zarek, Guest Lecturer: the skipped turns are on the opponent\'s panel for both players', () => {
    const s = ultimate('Ral Zarek, Guest Lecturer', 9, '-7');
    // the fixed seed flips four heads: four "skip the next turn" effects
    expect(s.continuousEffects.filter((e) => e.sourceName === 'Ral Zarek, Guest Lecturer')).toHaveLength(4);
    expect(skips(s, 'p1', 'p2')).toEqual(['Skips their next 4 turns (Ral Zarek, Guest Lecturer)']);
    expect(skips(s, 'p2', 'p2')).toEqual(['You skip your next 4 turns (Ral Zarek, Guest Lecturer)']);
    expect(skips(s, 'p1', 'p1')).toEqual([]);
  });

  it('Dovin, Architect of Law: "skips their next untap step" is shown on the board', () => {
    const s = ultimate('Dovin, Architect of Law', 10, '-9');
    expect(skips(s, 'p2', 'p2')).toEqual(['You skip your next untap step (Dovin, Architect of Law)']);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByText(/Skips their next untap step \(Dovin, Architect of Law\)/).length).toBeGreaterThan(0);
  });

  it('Sorin Markov: the coming controlled turn is shown before it begins', () => {
    const s = ultimate('Sorin Markov', 9, '-7');
    expect(texts(s, 'p1', 'p2')).toEqual(['You will control their next turn (Sorin Markov)']);
    expect(texts(s, 'p2', 'p2')).toEqual(['Alice will control your next turn (Sorin Markov)']);
  });

  it('Teferi, Timeless Voyager: the phased-out creature says it can\'t phase in, and until when', () => {
    const s = ultimate('Teferi, Timeless Voyager', 9, '-8');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    const v = viewFor(s, 'p2');
    expect(v.objects[bears]!.phasedOut).toBe(true);
    expect(lastingMarkers(v, v.objects[bears]!).map((m) => m.text)).toContain("Can't phase in until the end of Alice's next turn (Teferi, Timeless Voyager)");
  });
});
