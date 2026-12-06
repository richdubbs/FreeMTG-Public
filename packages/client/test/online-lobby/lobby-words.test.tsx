/**
 * Setting up an online game, in words (src/online/HostScreen.tsx, JoinScreen.tsx, LobbyPanel.tsx, errors.ts): the host's own deck refused for the
 * format is explained and blocks the start; the lobby of the host and of a seated guest names the format and says what the game waits for.
 */
import { act as reactAct, render, screen, within } from '@testing-library/react';
import type { OnlineLobbyMember, OnlineStatus, ServerMessage } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { NavProvider } from '../../src/app/nav';
import type { GameDeck } from '../../src/game/services';
import { HostScreen } from '../../src/online/HostScreen';
import { JoinScreen } from '../../src/online/JoinScreen';
import { explainOnlineError } from '../../src/online/errors';
import type { OnlineServices } from '../../src/online/setup';
import { testSettings } from '../game-fixtures';
import { IDLE, fakeLink, flush } from '../online-fakes';

const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };
const status = (s: Partial<OnlineStatus>): ServerMessage => ({ t: 'status', status: { ...IDLE, ...s } });

async function open(screenName: 'host' | 'join', initial?: ServerMessage[]) {
  const f = fakeLink(initial ? { initial } : {});
  const services: OnlineServices = { listDecks: async () => [green], openLink: () => f.link };
  render(<NavProvider initial={{ screen: screenName === 'host' ? 'hostOnline' : 'joinOnline' }}>{screenName === 'host' ? <HostScreen services={services} settings={testSettings()} /> : <JoinScreen services={services} settings={testSettings()} />}</NavProvider>);
  await reactAct(flush);
  await reactAct(flush);
  return f;
}

/** A member of an online lobby, as the server sends it. */
function member(id: string, name: string, extra: Partial<OnlineLobbyMember> = {}): OnlineLobbyMember {
  return { id, name, role: 'player', isHost: false, connected: true, deckReady: false, ...extra };
}

/** An open lobby of the given format, seen by `role`. */
const lobbyStatus = (role: 'host' | 'guest', format: string, members: OnlineLobbyMember[], maxPlayers: 2 | 3 | 4 = 2): ServerMessage =>
  status({ role, phase: 'waiting', port: 47620, lobby: { format, maxPlayers, phase: 'lobby', youId: role === 'host' ? 'm1' : 'm2', members } });

describe('the host', () => {
  it("the host's own deck refused for the format says to choose another (the words for hosting), and the lobby says what blocks the start", async () => {
    const e = explainOnlineError({ code: 'deckRejected', message: 'Your deck cannot be used for standard.' }, { hosting: true });
    expect(e.message).toBe('Your deck does not fit the format you picked.');
    expect(e.hint).toBe('Your deck cannot be used for Standard. Choose another deck or another format, then host again.');
    const f = await open('host', [
      lobbyStatus('host', 'standard', [member('m1', 'Alice', { isHost: true, deckName: green.name, deckError: 'Test Bear is not legal in Standard.' }), member('m2', 'Bob', { deckReady: true, deckName: 'Mono red' })]),
    ]);
    const lobby = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect(within(lobby).getByRole('alert').textContent).toBe('Test Bear is not legal in Standard.');
    expect(lobby.textContent).toMatch("Alice's deck has a problem for Standard.");
    expect((within(lobby).getByRole('button', { name: 'Start game' }) as HTMLButtonElement).disabled).toBe(true);
    expect(f.socket().sent).toEqual([]);
  });

  it('the lobby shows the format and says what the game waits for', async () => {
    await open('host', [lobbyStatus('host', 'commander', [member('m1', 'Alice', { isHost: true })])]);
    const lobby = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect((within(lobby).getByLabelText('Game type / Format') as HTMLSelectElement).value).toBe('commander');
    expect(lobby.textContent).toMatch('Need at least 2 seated players to start.');
    expect(lobby.textContent).toMatch('Pick any deck for Commander to get ready.');
  });

  it('the format list shows the format the host keeps by its name ("Commander", "Duel Commander")', async () => {
    await open('host', [lobbyStatus('host', 'Duel Commander', [member('m1', 'Alice', { isHost: true })], 2)]);
    const lobby = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect((within(lobby).getByLabelText('Game type / Format') as HTMLSelectElement).value).toBe('duel');
    expect(within(lobby).queryByRole('option', { name: '4 players' })).toBeNull();
  });

  it('the host adds a computer player, and picks a deck for it or removes it', async () => {
    const f = await open('host', [lobbyStatus('host', 'Commander', [member('m1', 'Alice', { isHost: true }), member('m3', 'Computer 1', { computer: true })], 4)]);
    const lobby = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect((within(lobby).getByLabelText('Game type / Format') as HTMLSelectElement).value).toBe('commander');
    expect(within(lobby).getByText('Computer')).toBeTruthy();
    reactAct(() => within(lobby).getByRole('button', { name: 'Add computer player' }).click());
    reactAct(() => within(lobby).getByRole('button', { name: 'Remove' }).click());
    await reactAct(flush);
    expect(f.socket().sent.map((m) => m.t)).toEqual(['lobbyAddComputer', 'lobbyRemoveComputer']);
  });
});

describe('a guest seated in the lobby', () => {
  it('sees the format and the player seats the host picked', async () => {
    await open('join', [lobbyStatus('guest', 'brawl', [member('m1', 'Alice', { isHost: true }), member('m2', 'Bob')], 3)]);
    const lobby = screen.getByRole('region', { name: 'Multiplayer lobby' });
    const facts = [...lobby.querySelectorAll('.online-facts dt, .online-facts dd')].map((el) => el.textContent);
    expect(facts).toEqual(['Format', 'Brawl', 'Player seats', '3 players (extra guests spectate)']);
    expect(within(lobby).getByRole('status').textContent).toBe('Waiting for the host to start the game…');
  });
});
