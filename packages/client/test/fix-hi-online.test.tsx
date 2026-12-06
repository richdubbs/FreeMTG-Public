/** The Join screen of a 3-4 player game: a guest in the lobby whose host stops hosting is told the table was closed, and why. */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import type { OnlineLobbyStatus, ServerMessage } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { NavProvider } from '../src/app/nav';
import type { GameDeck } from '../src/game/services';
import { JoinScreen } from '../src/online/JoinScreen';
import type { OnlineServices } from '../src/online/setup';
import { testSettings } from './game-fixtures';
import { fakeLink, flush } from './online-fakes';
import { statusMsg, table, tableStatus } from './m12-online/fixtures';

const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };

describe('Join a game of 3 or 4 players: the host stops hosting', () => {
  it('the lobby gives way to a message that the table was closed, with the reason', async () => {
    const f = fakeLink({});
    const services: OnlineServices = { listDecks: async () => [green], openLink: () => f.link };
    render(
      <NavProvider initial={{ screen: 'joinOnline' }}>
        <JoinScreen services={services} settings={testSettings()} />
      </NavProvider>,
    );
    await reactAct(flush);
    await reactAct(flush);
    // The guest joins by the host's address and picks a deck inside the lobby.
    fireEvent.change(screen.getByLabelText('Server IP address'), { target: { value: '203.0.113.7:47620' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join lobby' }));
    await reactAct(flush);
    const lobby: OnlineLobbyStatus = {
      format: 'casual',
      maxPlayers: 3,
      phase: 'lobby',
      youId: 'm2',
      members: [
        { id: 'm1', name: 'Alice', role: 'player', isHost: true, connected: true, deckName: green.name, deckReady: true },
        { id: 'm2', name: 'Bob', role: 'player', isHost: false, connected: true, deckReady: false },
      ],
    };
    const waiting = tableStatus({ role: 'guest', me: 'p2', phase: 'waiting', players: table(3, [], 2), lobby });
    reactAct(() => {
      f.socket().push(statusMsg(waiting));
      f.socket().reply('joinLobby');
    });
    await reactAct(flush);
    expect(screen.getByRole('region', { name: 'Multiplayer lobby' })).toBeTruthy();
    reactAct(() => {
      f.socket().push(statusMsg({ ...waiting, phase: 'closed', closedReason: 'host left: the host left the game' }));
      f.socket().push({ t: 'notice', kind: 'opponentLeft', text: 'The game is closed: host left: the host left the game.', player: 'p1' } as ServerMessage);
    });
    await reactAct(flush);
    expect(screen.queryByRole('region', { name: 'Multiplayer lobby' })).toBeNull();
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/closed/i);
    expect(alert.textContent).toMatch(/host left the game/);
  });
});
