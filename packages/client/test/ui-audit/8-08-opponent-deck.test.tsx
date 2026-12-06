/**
 * Which deck the computer plays: a local game names each player's deck under their name plate during the game, and the end screen of every game lists
 * the decks played. Every deck at the table was chosen in the open on New game, so nothing hidden is shown.
 */
import { render, screen, within } from '@testing-library/react';
import { applyAction, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { deckNamesByPlayer, PlayerDeckNamesContext } from '../../src/board/deckNames';
import { GameOver } from '../../src/game/GameOver';
import { scenario } from '../../../engine/test/m3/scenario';
import { ALICE, BOB, playGame } from '../board/fixtures';

const setup = {
  seats: [
    { name: 'Alice', deckId: 'd1', by: 'person' as const },
    { name: 'Bob', deckId: 'd2', by: 'computer' as const },
  ],
  deckNames: ['Practice: Red burn', 'Practice: Green stompy'],
  format: 'casual',
  start: { startingLife: 20, firstPlayer: 'random' as const },
};

describe('the computer\'s deck', () => {
  it('New game seats map to player ids in order; an empty name is left out', () => {
    expect(deckNamesByPlayer(['Elves', 'Goblins', '', 'Merfolk'])).toEqual({ p1: 'Elves', p2: 'Goblins', p4: 'Merfolk' });
  });

  it('omits the redundant deck-name strips from the table player plates', () => {
    const c = playGame(2).captured.find((x) => x.turn === 1 && x.view.viewer === ALICE)!;
    render(
      <PlayerDeckNamesContext.Provider value={deckNamesByPlayer(setup.deckNames)}>
        <GameBoard view={c.view} />
      </PlayerDeckNamesContext.Provider>,
    );
    expect(document.querySelector(`section.player-panel[data-player-id="${BOB}"] .player-deck`)).toBeNull();
    expect(document.querySelector(`section.player-panel[data-player-id="${ALICE}"] .player-deck`)).toBeNull();
  });

  it('a game without deck names (online, a replay) shows none', () => {
    const c = playGame(2).captured.find((x) => x.turn === 1 && x.view.viewer === ALICE)!;
    render(<GameBoard view={c.view} />);
    expect(document.querySelector('.player-deck')).toBeNull();
  });

  it('the end screen of a two-player game lists the decks played', () => {
    const s = applyAction(scenario(['Lightning Bolt']), { type: 'concede', player: 'p1' }).state;
    render(<GameOver view={viewFor(s, 'p1')} result={s.result!} onNewGame={() => {}} onHome={() => {}} setup={setup} />);
    const rows = within(screen.getByRole('list', { name: 'Decks played' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(rows).toEqual(['AlicePractice: Red burn', 'BobPractice: Green stompy']);
  });

  it('without New game\'s setup the end screen has no deck list', () => {
    const s = applyAction(scenario(['Lightning Bolt']), { type: 'concede', player: 'p1' }).state;
    render(<GameOver view={viewFor(s, 'p1')} result={s.result!} onNewGame={() => {}} onHome={() => {}} />);
    expect(screen.queryByRole('list', { name: 'Decks played' })).toBeNull();
  });
});
