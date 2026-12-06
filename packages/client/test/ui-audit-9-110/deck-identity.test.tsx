/**
 * The deck's color identity (CR 903.4, 903.4c) shown in each player's command zone: both partners' colors together, in WUBRG order; colorless as {C};
 * nothing when a commander's identity is unknown or outside a Commander game.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { deckIdentity, deckIdentityWords } from '../../src/board/commander';
import { BEAR, FOREST, KRAUM, TITANIA, TYMNA, commanderState, view } from '../m11/fixtures';
import { GameSession, commanderOptions, viewFor } from '@openmtg/engine';
import { manaCostName } from '../../src/cards';

afterEach(cleanup);

const player = (s: GameState, id: string) => s.players.find((p) => p.id === id)!;
const zone = (name: string) => screen.getByRole('group', { name: `${name}'s command zone` });

function withIdentities(): GameState {
  const s = commanderState();
  player(s, 'p1').commanders![0]!.identity = ['G'];
  player(s, 'p2').commanders![0]!.identity = ['U', 'R'];
  player(s, 'p2').commanders![1]!.identity = ['W', 'B'];
  return s;
}

describe('the deck color identity beside the commanders', () => {
  it('partners: the colors of both, in WUBRG order, with words for screen readers', () => {
    const s = withIdentities();
    expect(deckIdentity(player(s, 'p2'))).toEqual(['W', 'U', 'B', 'R']);
    expect(deckIdentityWords(['W', 'U', 'B', 'R'])).toBe('white, blue, black and red');
    render(<GameBoard view={view(s, 'p1')} />);
    const bob = within(zone('Bob'));
    const line = bob.getByLabelText('Deck color identity: white, blue, black and red');
    expect(line.textContent).toContain('Colors');
    expect(within(line).getByRole('img', { name: manaCostName('{W}{U}{B}{R}') })).toBeTruthy();
    expect(within(zone('Alice')).getByLabelText('Deck color identity: green')).toBeTruthy();
  });

  it('a colorless commander shows {C}', () => {
    const s = withIdentities();
    player(s, 'p1').commanders![0]!.identity = [];
    render(<GameBoard view={view(s, 'p1')} />);
    const line = within(zone('Alice')).getByLabelText('Deck color identity: colorless');
    expect(within(line).getByRole('img', { name: manaCostName('{C}') })).toBeTruthy();
  });

  it('no line when an identity is unknown (never a guess)', () => {
    const s = withIdentities();
    player(s, 'p2').commanders![1]!.identity = null;
    render(<GameBoard view={view(s, 'p1')} />);
    expect(within(zone('Bob')).queryByLabelText(/Deck color identity/)).toBeNull();
  });

  it('the focused layout: an unfocused opponent\'s strip says the colors too', () => {
    const deck = [...Array<string>(20).fill(FOREST.id), ...Array<string>(20).fill(BEAR.id)];
    const s = structuredClone(
      new GameSession({
        seed: '9-110-strip',
        players: [
          { id: 'p1', name: 'Alice', deck, commanders: [TITANIA.id] },
          { id: 'p2', name: 'Bob', deck, commanders: [TITANIA.id] },
          { id: 'p3', name: 'Carol', deck, commanders: [KRAUM.id, TYMNA.id] },
          { id: 'p4', name: 'Dan', deck, commanders: [TITANIA.id] },
        ],
        defs: [FOREST, BEAR, TITANIA, KRAUM, TYMNA],
        options: { skipMulligans: true, startingPlayer: 'p1', commander: commanderOptions('commander'), multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
      }).state,
    ) as GameState;
    const carol = s.players.find((p) => p.id === 'p3')!;
    carol.commanders![0]!.identity = ['U', 'R'];
    carol.commanders![1]!.identity = ['W', 'B'];
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} tableLayout="focused" />);
    const line = container.querySelector('.opponent-strip[data-player-id="p3"] .strip-identity')!;
    expect(line.getAttribute('aria-label')).toBe('Deck color identity: white, blue, black and red');
    expect(line.textContent).toContain('Colors');
  });
});
