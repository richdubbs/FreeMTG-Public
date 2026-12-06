/**
 * Flexible open-lobby tests over real loopback UDP (127.0.0.1):
 * - Host opens a lobby with no join code and no pre-selected deck.
 * - Unlimited guests join by IP:Port only; up to maxPlayers sit in playing seats and extras spectate live.
 * - Format, maxPlayers, roles (Play <-> Spectate), and decks are configured live inside the lobby.
 * - Seated players receive private views; spectators (including mid-game joiners) receive live public views (CR 400.2).
 * - Host can return everyone to the lobby without disconnecting.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { HIDDEN_DEF } from '@openmtg/engine';
import { autoAction } from '../src/game/autoplay';
import { LobbyGuest } from '../src/game/lobbyGuest';
import { LobbyHost } from '../src/game/lobbyHost';
import { deck, FAST_LINK, fixtureDb, until } from './helpers';

const DECK_A = deck({ Forest: 13, 'Grizzly Bears': 17 });
const DECK_B = deck({ Mountain: 13, 'Hill Giant': 8, 'Raging Goblin': 9 });

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const c of cleanups.splice(0)) await c();
});

async function startLobby(extra: Partial<Parameters<typeof LobbyHost.start>[0]> = {}): Promise<LobbyHost> {
  const host = await LobbyHost.start({
    name: 'HostHana',
    cards: fixtureDb(),
    format: 'casual',
    maxPlayers: 4,
    port: 0,
    address: '127.0.0.1',
    seed: 'lobby-test-1',
    gameOptions: { skipMulligans: true } as never,
    link: FAST_LINK,
    ...extra,
  });
  cleanups.push(() => host.close());
  return host;
}

async function joinLobby(host: LobbyHost, name: string): Promise<LobbyGuest> {
  const guest = await LobbyGuest.join({
    host: '127.0.0.1',
    port: host.port,
    name,
    link: FAST_LINK,
    handshakeTimeout: 3000,
  });
  cleanups.push(() => guest.leave());
  return guest;
}

describe('open multiplayer lobby (IP-only, unlimited spectators)', () => {
  it('supports unlimited joiners, in-lobby settings & role swaps, live spectators, mid-game spectators, and return to lobby', async () => {
    const host = await startLobby();

    // 5 guests join by IP:Port with no join code and no pre-selected deck -> 6 total in lobby (4 players + 2 spectators)
    const guests: LobbyGuest[] = [];
    for (const name of ['Gus', 'Cara', 'Dan', 'Eve', 'Frank']) {
      guests.push(await joinLobby(host, name));
    }

    await until(() => host.lobbySnapshot().members.length === 6 && guests.every((g) => g.lobby?.members.length === 6));
    const snap6 = host.lobbySnapshot();
    expect(snap6.members.filter((m) => m.role === 'player')).toHaveLength(4);
    expect(snap6.members.filter((m) => m.role === 'spectator')).toHaveLength(2);
    expect(guests[3]!.isSpectator).toBe(true); // Eve
    expect(guests[4]!.isSpectator).toBe(true); // Frank

    // Host lowers maxPlayers to 2 inside the lobby -> excess seated players move to spectator
    const cfgRes = await host.setConfig({ format: 'casual', maxPlayers: 2 });
    expect(cfgRes.ok).toBe(true);
    await until(() => guests[0]!.lobby?.maxPlayers === 2);
    expect(host.lobbySnapshot().members.filter((m) => m.role === 'player')).toHaveLength(2);
    expect(host.lobbySnapshot().members.filter((m) => m.role === 'spectator')).toHaveLength(4);

    // Gus (seated) switches to spectate; Eve (spectator) takes the open seat!
    guests[0]!.setRole('spectator');
    await until(() => host.lobbySnapshot().members.filter((m) => m.role === 'player').length === 1);
    guests[3]!.setRole('player');
    await until(() => !guests[3]!.isSpectator);
    expect(guests[0]!.isSpectator).toBe(true);

    // Host and Eve pick decks inside the lobby
    await host.setHostDeck(DECK_A, 'Green Bears');
    guests[3]!.setDeck(DECK_B, 'Red Aggro');
    await until(() => {
      const m = host.lobbySnapshot().members.find((x) => x.name === 'Eve');
      return m?.deckReady === true && m.deckName === 'Red Aggro';
    });

    // Spectator chat works inside the lobby and reaches other members with senderName
    const hostChats: { text: string; senderName: string }[] = [];
    host.on('chat', (text, _from, senderName) => hostChats.push({ text, senderName }));
    guests[4]!.chat('Good luck everyone!');
    await until(() => hostChats.some((c) => c.text === 'Good luck everyone!' && c.senderName === 'Frank'));

    // Start the game!
    const started = await host.startGame();
    expect(started.ok).toBe(true);
    await until(() => guests[3]!.view !== null && guests[0]!.view !== null && guests[4]!.view !== null);

    // Answer the initial playFirst decision so both players draw their 7-card opening hands
    const firstPending = host.hostView()!.pending;
    if (firstPending && firstPending.kind === 'playFirst') {
      if (firstPending.player === host.hostPlayerId) {
        const a = autoAction(host.hostView()!, host.hostLegal(), host.hostPlayerId)!;
        expect(host.act(a).ok).toBe(true);
      } else {
        const a = autoAction(guests[3]!.view!, guests[3]!.legal, guests[3]!.player!)!;
        expect((await guests[3]!.act(a)).ok).toBe(true);
      }
      await until(() => Object.values(guests[3]!.view!.objects).some((o) => o.zone === 'hand'));
      await until(() => Object.values(guests[4]!.view!.objects).some((o) => o.zone === 'hand'));
    }

    // Seated player Eve gets her private view (viewer !== null, sees her own 7-card hand; host's hand is hidden)
    const eveView = guests[3]!.view!;
    expect(eveView.viewer).toBe(guests[3]!.player);
    const eveOwnHand = Object.values(eveView.objects).filter((o) => o.zone === 'hand' && o.owner === eveView.viewer);
    const eveOppHand = Object.values(eveView.objects).filter((o) => o.zone === 'hand' && o.owner !== eveView.viewer);
    expect(eveOwnHand.length).toBe(7);
    expect(eveOwnHand.every((o) => o.defId !== HIDDEN_DEF)).toBe(true);
    expect(eveOppHand.length).toBe(7);
    expect(eveOppHand.every((o) => o.defId === HIDDEN_DEF)).toBe(true);

    // Spectators (Gus & Frank) get public-only view (viewer === null, ALL 14 hand cards hidden, CR 400.2)
    const specView = guests[4]!.view!;
    expect(specView.viewer).toBeNull();
    const specHandCards = Object.values(specView.objects).filter((o) => o.zone === 'hand');
    expect(specHandCards.length).toBe(14);
    expect(specHandCards.every((o) => o.defId === HIDDEN_DEF)).toBe(true);

    // Spectator attempting an action is refused
    const specAct = await guests[4]!.act({ type: 'pass', player: 'p1' });
    expect(specAct.ok).toBe(false);

    // A 6th guest joins MID-GAME and immediately receives the live public spectator view!
    const lateJoiner = await joinLobby(host, 'Grace');
    await until(() => lateJoiner.view !== null);
    expect(lateJoiner.isSpectator).toBe(true);
    expect(lateJoiner.view!.viewer).toBeNull();
    const lateHands = Object.values(lateJoiner.view!.objects).filter((o) => o.zone === 'hand');
    expect(lateHands.length).toBe(14);
    expect(lateHands.every((o) => o.defId === HIDDEN_DEF)).toBe(true);

    // Host returns everyone to the lobby without disconnecting
    const ret = host.returnToLobby();
    expect(ret.ok).toBe(true);
    await until(() => guests[3]!.lobby?.phase === 'lobby' && lateJoiner.lobby?.phase === 'lobby');
    expect(guests[3]!.view).toBeNull();
    expect(host.lobbySnapshot().members.length).toBe(7);
  });
});

describe('computer players in the lobby', () => {
  it('the host adds a computer to a free seat, picks its deck, and the computer acts only for its own seat once the game starts', async () => {
    const host = await startLobby({ maxPlayers: 2 });
    const added = host.addComputer();
    expect(added.ok).toBe(true);
    const id = added.ok ? added.memberId : '';
    expect(host.addComputer()).toEqual({ ok: false, error: 'All 2 player seats are full.' });
    expect(host.lobbySnapshot().members.find((m) => m.id === id)).toMatchObject({ name: 'Computer 1', role: 'player', computer: true, connected: true });
    expect(host.setMemberRole(id, 'spectator').ok).toBe(false);
    expect(await host.setComputerDeck(id, DECK_B, 'Red')).toEqual({ ok: true });
    await host.setHostDeck(DECK_A, 'Green');
    expect(await host.startGame()).toEqual({ ok: true });
    const [cpu] = host.computerPlayers;
    expect(cpu).toBeDefined();
    expect(host.actAs(host.hostPlayerId!, { type: 'concede', player: host.hostPlayerId! }).ok).toBe(false);
    expect(host.actAs(cpu!, { type: 'concede', player: cpu! }).ok).toBe(true);
    expect(host.state?.result).not.toBeNull();
    expect(host.returnToLobby().ok).toBe(true);
    expect(host.removeComputer(id)).toEqual({ ok: true });
    expect(host.lobbySnapshot().members.map((m) => m.id)).toEqual([host.hostMemberId]);
  });
});
