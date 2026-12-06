/**
 * The Host and Join screens of a 3-4 player game with a fake local server socket (normal traffic only): the host opens a lobby and sets its player
 * seats there; guests join by address and sit down or watch; the host starts the game once every seated player has a deck, and the game opens by itself.
 */
import { act as reactAct, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { OnlineLobbyMember, ServerMessage } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { NavProvider, useNav, type Route } from '../../src/app/nav';
import type { GameDeck } from '../../src/game/services';
import { HostScreen } from '../../src/online/HostScreen';
import { JoinScreen } from '../../src/online/JoinScreen';
import { explainOnlineError } from '../../src/online/errors';
import { toOnlineDeck, type OnlineServices } from '../../src/online/setup';
import { testSettings } from '../game-fixtures';
import { IDLE, fakeLink, flush } from '../online-fakes';
import { statusMsg, table, tableStatus, tableViews } from './fixtures';

const commander: GameDeck = { id: 'saved:cmd', name: 'Commander deck', deck: { main: [{ name: 'Forest', count: 99 }], sideboard: [], commander: [{ name: 'Test Bear', count: 1 }] } };
const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };
const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
const disabled = (el: Element) => (el as HTMLButtonElement).disabled;

function setup(initial?: ServerMessage[]) {
  const f = fakeLink(initial ? { initial } : {});
  const services: OnlineServices = { listDecks: async () => [green, commander], openLink: () => f.link };
  let route: Route = { screen: 'home' };
  function Shell() {
    const nav = useNav();
    route = nav.route;
    if (nav.route.screen === 'hostOnline') return <HostScreen services={services} settings={testSettings()} />;
    if (nav.route.screen === 'joinOnline') return <JoinScreen services={services} settings={testSettings()} />;
    return <p data-testid="route">{nav.route.screen}</p>;
  }
  const open = async (start: 'hostOnline' | 'joinOnline') => {
    render(
      <NavProvider initial={{ screen: start }}>
        <Shell />
      </NavProvider>,
    );
    await reactAct(flush);
    await reactAct(flush);
  };
  return { ...f, open, route: () => route };
}

async function choose(label: string, value: string) {
  await reactAct(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
}

/** A member of an online lobby, as the server sends it. */
function member(id: string, name: string, extra: Partial<OnlineLobbyMember> = {}): OnlineLobbyMember {
  return { id, name, role: 'player', isHost: false, connected: true, deckReady: false, ...extra };
}

/** An open lobby (waiting for the host to start) of up to `maxPlayers` seated players, seen by `role` (`you`: this page's member id). */
function lobbyMsg(role: 'host' | 'guest', you: string, members: OnlineLobbyMember[], maxPlayers: 2 | 3 | 4 = 3): ServerMessage {
  return statusMsg({ ...IDLE, role, phase: 'waiting', port: 47620, lobby: { format: 'casual', maxPlayers, phase: 'lobby', youId: you, members } });
}

const alice = (extra: Partial<OnlineLobbyMember> = {}) => member('m1', 'Alice', { isHost: true, ...extra });
const ready = { deckReady: true, deckName: 'My green deck' };

describe('Host a lobby of 3 or 4 players', () => {
  it('Player seats: 2 / 3 / 4, chosen in the lobby and sent to the server', async () => {
    const s = setup([lobbyMsg('host', 'm1', [alice()], 2)]);
    await s.open('hostOnline');
    const seats = screen.getByLabelText('Player seats') as HTMLSelectElement;
    expect([...seats.options].map((o) => o.value)).toEqual(['2', '3', '4']);
    expect(seats.value).toBe('2');
    await choose('Player seats', '3');
    expect(s.socket().last('lobbyConfig')).toMatchObject({ t: 'lobbyConfig', maxPlayers: 3 });
  });

  it('shows the seated players and the spectators, starts only when every seated player has a deck, and opens the game at the start', async () => {
    const s = setup([lobbyMsg('host', 'm1', [alice()])]);
    await s.open('hostOnline');
    const sock = s.socket();
    const region = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect(text(within(region).getByLabelText('Lobby counts'))).toBe('Players: 1 / 3Spectators: 0');
    expect(disabled(within(region).getByRole('button', { name: 'Start game' }))).toBe(true);
    expect(text(region)).toMatch('Need at least 2 seated players to start.');
    // The host picks a deck; Bob and Carol join and sit down; Dan watches.
    await choose('Deck', green.id);
    expect(sock.last('lobbyDeck')).toMatchObject({ t: 'lobbyDeck', deck: toOnlineDeck(green.deck), deckName: green.name });
    reactAct(() => {
      sock.reply('lobbyDeck');
      sock.push(lobbyMsg('host', 'm1', [alice(ready), member('m2', 'Bob', ready), member('m3', 'Carol'), member('m4', 'Dan', { role: 'spectator' })]));
    });
    await reactAct(flush);
    expect(within(within(region).getByRole('list', { name: 'Seated players' })).getAllByRole('listitem').map(text)).toEqual([
      'AliceHostYouReady · My green deck',
      'BobReady · My green deckMove to Spectate',
      'CarolChoosing deck…Move to Spectate',
    ]);
    expect(text(within(region).getByRole('list', { name: 'Spectators' }))).toMatch(/^DanWatching live/);
    expect(text(region)).toMatch('Waiting for Carol to choose a deck.');
    expect(disabled(within(region).getByRole('button', { name: 'Start game' }))).toBe(true);
    // Carol is ready: the host starts the game, and the screen opens the table.
    reactAct(() => sock.push(lobbyMsg('host', 'm1', [alice(ready), member('m2', 'Bob', ready), member('m3', 'Carol', ready), member('m4', 'Dan', { role: 'spectator' })])));
    fireEvent.click(within(region).getByRole('button', { name: 'Start game' }));
    await reactAct(flush);
    expect(sock.last('lobbyStart')).toBeDefined();
    const g = tableViews(3);
    reactAct(() => {
      sock.reply('lobbyStart');
      sock.push(statusMsg(tableStatus({ role: 'host', me: 'p1' })));
      sock.push(g.msg('p1'));
    });
    await waitFor(() => expect(s.route().screen).toBe('game'));
    const r = s.route() as Extract<Route, { screen: 'game' }>;
    expect(r.connection.view().viewer).toBe('p1');
    expect(r.connection.view().players).toHaveLength(3);
  });

  it('Close lobby leaves the lobby', async () => {
    const s = setup([lobbyMsg('host', 'm1', [alice(), member('m2', 'Bob')], 4)]);
    await s.open('hostOnline');
    const region = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect(text(within(region).getByLabelText('Lobby counts'))).toMatch('Players: 2 / 4');
    fireEvent.click(within(region).getByRole('button', { name: 'Close lobby' }));
    await reactAct(flush);
    expect(s.socket().last('leave')).toBeDefined();
  });
});

describe('Join a lobby of 3 or 4 players', () => {
  async function join(s: ReturnType<typeof setup>) {
    await s.open('joinOnline');
    fireEvent.change(screen.getByLabelText('Server IP address'), { target: { value: '203.0.113.7:47620' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join lobby' }));
    await reactAct(flush);
  }

  it('joins by address, waits in the lobby with the others, and opens the game at the start', async () => {
    const s = setup();
    await join(s);
    const sock = s.socket();
    expect(sock.last('joinLobby')).toMatchObject({ t: 'joinLobby', address: '203.0.113.7:47620', name: 'Player 1' });
    reactAct(() => {
      sock.push(lobbyMsg('guest', 'm3', [alice(ready), member('m2', 'Bob', ready), member('m3', 'Carol')], 4));
      sock.reply('joinLobby');
    });
    await reactAct(flush);
    const region = screen.getByRole('region', { name: 'Multiplayer lobby' });
    expect(text(within(region).getByRole('heading', { level: 2 }))).toBe('Multiplayer Lobby');
    expect(within(within(region).getByRole('list', { name: 'Seated players' })).getAllByRole('listitem').map(text)).toEqual([
      'AliceHostReady · My green deck',
      'BobReady · My green deck',
      'CarolYouChoosing deck…',
    ]);
    expect(text(within(region).getByRole('status'))).toBe('Waiting for the host to start the game…');
    expect(screen.queryByRole('button', { name: 'Join lobby' })).toBeNull();
    // The host starts the game.
    const g = tableViews(4);
    reactAct(() => {
      sock.push(statusMsg(tableStatus({ role: 'guest', me: 'p3', seats: 4, players: table(4) })));
      sock.push(g.msg('p3'));
    });
    await waitFor(() => expect(s.route().screen).toBe('game'));
    expect((s.route() as Extract<Route, { screen: 'game' }>).connection.view().viewer).toBe('p3');
  });

  it('Leave lobby gives the seat back', async () => {
    const s = setup();
    await join(s);
    reactAct(() => {
      s.socket().push(lobbyMsg('guest', 'm2', [alice(), member('m2', 'Bob')]));
      s.socket().reply('joinLobby');
    });
    await reactAct(flush);
    fireEvent.click(screen.getByRole('button', { name: 'Leave lobby' }));
    await reactAct(flush);
    expect(s.socket().last('leave')).toBeDefined();
    reactAct(() => {
      s.socket().push(statusMsg(IDLE));
      s.socket().reply('leave');
    });
    await reactAct(flush);
    expect(screen.queryByRole('region', { name: 'Multiplayer lobby' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Join lobby' })).toBeTruthy();
  });

  it('explains a seat that is taken (its code is spent) and a game that waits for every seat', () => {
    expect(explainOnlineError({ code: 'gameFull', message: 'Seat 3 is taken (each join code admits one player).' })).toEqual({
      message: 'That seat is taken.',
      hint: 'Seat 3 already has its player. Each join code admits one player: ask the host for the code of a seat that is still open.',
    });
    expect(explainOnlineError({ code: 'gameFull', message: 'This game already has two players.' }).message).toBe('The host already has another player in this game.');
    expect(explainOnlineError({ code: 'notStarted', message: 'The game starts when every seat is taken.' }).message).toBe('The game starts when every seat is taken.');
    expect(explainOnlineError({ code: 'notStarted', message: 'The game starts when the guest joins.' }).message).toBe('The game starts when the other player joins.');
  });

  it("a request this page's own server did not answer is not blamed on the host (Leave that game)", () => {
    expect(explainOnlineError({ code: 'timeout', message: 'The local FreeMTG server did not answer in time.' }).message).toBe('Your FreeMTG server did not answer in time.');
    expect(explainOnlineError({ code: 'timeout', message: 'No answer from 203.0.113.5:47620.' }).message).toBe('The host did not answer in time.');
  });

  it('a game the server has open: the other players are named, and the lobby is said', async () => {
    const waiting = tableStatus({ role: 'guest', me: 'p2', phase: 'waiting', players: table(3, [], 2) });
    const s = setup([statusMsg(waiting)]);
    await s.open('hostOnline');
    expect(text(screen.getByRole('region', { name: 'Open game' }))).toMatch('You are in a game with Alice on this FreeMTG server (waiting in the lobby).');
  });
});
