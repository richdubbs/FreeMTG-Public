/**
 * The end screen of a two-player game says how the game ended, not only who is left (CR 104.2a, 104.4a, 704.5a-c), and gives a short summary: the turn
 * it ended on and each player's final life and poison counters. Real engine states.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameOver, rematchNote } from '../src/game/GameOver';
import { passBoth, scenario } from '../../engine/test/m3/scenario';

/** A game where `mut` sets up the loss; the state-based actions are checked when the next player receives priority (CR 704.3). */
function ended(mut: (s: GameState) => void): GameState {
  const s = structuredClone(scenario(['Lightning Bolt']));
  mut(s);
  let next = applyAction(s, { type: 'pass', player: s.pending!.player }).state;
  if (!next.result) next = passBoth(next);
  expect(next.result).not.toBeNull();
  return next;
}

function show(s: GameState): string {
  const { container } = render(<GameOver view={viewFor(s, 'p1')} result={s.result!} onNewGame={() => {}} onHome={() => {}} />);
  return container.textContent ?? '';
}

describe('the end screen says how a two-player game ended', () => {
  it('0 life (CR 704.5a), with the final life totals and the turn', () => {
    const text = show(ended((s) => void (s.players[1]!.life = 0)));
    expect(text).toContain('Alice wins');
    expect(screen.getByText('Bob lost: has 0 or less life.')).toBeTruthy();
    expect(screen.getByText('Ended on turn 1. Alice 20 life · Bob 0 life.')).toBeTruthy();
  });

  it('ten poison counters (CR 704.5c): the summary shows the poison', () => {
    show(ended((s) => void (s.players[1]!.poison = 10)));
    expect(screen.getByText('Bob lost: has ten or more poison counters.')).toBeTruthy();
    expect(screen.getByText(/Bob 20 life, 10 poison\.$/)).toBeTruthy();
  });

  it('an empty library (CR 704.5b)', () => {
    show(ended((s) => void (s.players[1]!.drewFromEmptyLibrary = true)));
    expect(screen.getByText('Bob lost: attempted to draw from an empty library.')).toBeTruthy();
  });

  it('a draw: both players at 0 life at once (CR 104.4a) says why each lost', () => {
    const text = show(
      ended((s) => {
        s.players[0]!.life = 0;
        s.players[1]!.life = 0;
      }),
    );
    expect(text).toContain('The game is a draw');
    expect(screen.getByText('Alice lost: has 0 or less life.')).toBeTruthy();
    expect(screen.getByText('Bob lost: has 0 or less life.')).toBeTruthy();
  });

  it('a concession keeps its own line and no second loss line (CR 104.3a)', () => {
    const s = applyAction(scenario(['Lightning Bolt']), { type: 'concede', player: 'p2' }).state;
    show(s);
    expect(screen.getByText('Bob conceded.')).toBeTruthy();
    expect(screen.queryByText(/^Bob lost:/)).toBeNull();
  });
});

describe('a rematch says it is a new single game, not the next game of a match (no best of three, CR 100.6)', () => {
  const setup = (firstPlayer: 'random' | number) => ({
    seats: [
      { name: 'Alice', deckId: 'd1', by: 'person' as const },
      { name: 'Bob', deckId: 'd2', by: 'computer' as const },
    ],
    deckNames: ['Elves', 'Goblins'],
    format: 'casual',
    start: { startingLife: 20, firstPlayer },
  });

  it('two players: the note under Rematch, and Change decks to swap decks before it', () => {
    const s = ended((g) => void (g.players[1]!.life = 0));
    let changed = 0;
    render(
      <GameOver view={viewFor(s, 'p1')} result={s.result!} onRematch={() => {}} onNewGame={() => {}} onHome={() => {}} setup={setup('random')} onChangeDecks={() => changed++} />,
    );
    expect(screen.getByText('A rematch is a new single game: no match score is kept. Who plays first is drawn at random again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Change decks' }));
    expect(changed).toBe(1);
  });

  it('no rematch offered (an online game): no note and no Change decks', () => {
    const s = ended((g) => void (g.players[1]!.life = 0));
    render(<GameOver view={viewFor(s, 'p1')} result={s.result!} onNewGame={() => {}} onHome={() => {}} />);
    expect(screen.queryByText(/A rematch is a new single game/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change decks' })).toBeNull();
  });

  it('a set starting player plays first again, whoever lost', () => {
    expect(rematchNote(setup(1), false)).toBe('A rematch is a new single game: no match score is kept. Bob plays first again.');
    expect(rematchNote(setup('random'), true)).toBe('A rematch is a new single game: no match score is kept. The seats and who plays first are drawn at random again.');
    expect(rematchNote(undefined, false)).toBe('A rematch is a new single game: no match score is kept. Who plays first is drawn at random again.');
  });
});
