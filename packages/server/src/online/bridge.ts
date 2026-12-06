/**
 * The bridge between the browser and packages/net. The browser cannot open UDP sockets, so its own
 * local server plays: hosting, this server runs the authoritative game (GameHost: UDP port, generated join code, the host's deck checked for the
 * format); joining, it is the guest (GameGuest). The browser talks to the bridge over the localhost socket (socket.ts) with the messages of api.ts:
 *
 * - each browser gets only its own player's view (`viewFor` of the host's state for the host player; the guest's server gets the guest's from the host
 *   and has no other), the events of each change redacted for that player (the event feed), and its legal actions; the guest's manual adjustments
 *   reach the host's browser in words only (CR 400.2: their raw ops name the guest's hidden cards by real id, m4);
 * - actions come back over the same socket and are checked (messages.ts: shape, player, and that they fit the current view and its legal actions)
 *   before they go to the game; the host's engine then decides (CR 734);
 * - after game over (CR 104.1) the link stays up until a side leaves (FIX-NET gap 1): `leave` closes it with a bye for the other side.
 *
 * The browser socket is replaceable: closing it (a reload) does not end the game, and the next socket gets the status, the current view and (M12F) the
 * table's chat so far (`chatHistory`, the last CHAT_HISTORY_LINES lines of this game). Nothing a
 * browser sends can throw out of here: a failure becomes an error reply.
 *
 * M12-5a (m12 design 6, sites S1-S13): a 3-4 player game (`host` with `seats`). The host's status carries one join code per guest seat (`codes`) and the
 * table (`players`: links, drop clocks, players who left); both sides wait in the lobby (`waiting`) until every seat is taken; notices name their player;
 * every player answers every other player's manual adjustments (`manual`); chat lines carry their sender; the host's Leave concedes and keeps serving the
 * game for the others (`spectating`; a second Leave, or stopping the server, ends it for everyone). A two-player game is milestone 9's, message for message,
 * but for one change: the host's own manual adjustments wait for the guest's answer, as in a 3-4 player game (the host's browser gets
 * its proposal with `player` and `waiting`, the guest's browser the proposal to answer with `manual`, both the `manualClosed` with its outcome).
 *
 * RPL-3 (replays design 6, 7.2, 16.3): replays of online games, with 2-4 players. The browser's `replayConsent` (its player's "Show my cards in
 * replays", default off) goes to the host's GameHost (`setReplayConsent`), or from a guest's server to the host (`GameGuest.setReplayConsent`); the
 * status's `replay` says the replay's id, this player's choice (a guest's as the host has it: one made while the link is down waits, `pending`, and is
 * sent on the reconnection), the host's list of who agreed, and whether the game was shared. Hosting, this server
 * writes the game's record as it goes (online/replays.ts: the start, each action, every player's choice, the end), also after the browser left: the
 * record's lines are the host's, not the page's. Joining, a game the host shares (after the end, every player agreed) goes to the browser as
 * `replayGame`, and again to every new socket.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import type {
  CardSource, GameGuest, GameHost, GuestOptions, HostOptions, LinkOptions, LobbyGuest, LobbyGuestOptions, LobbyHost, LobbyHostOptions,
  LobbyStateMessage, ManualProposal,
} from '@openmtg/net';
import { cleanText, LobbyGuest as LobbyGuestImpl, LobbyHost as LobbyHostImpl, NetError, newReplayId } from '@openmtg/net';
import { repeatSummary, viewFor, type GameEvent, type GameView, type LegalAction, type PlayerId, type ReplayApp } from '@openmtg/engine';
import { AI_STOPS, computerDelayMs, runComputer } from '@openmtg/play';
import {
  CHAT_HISTORY_LINES, DEFAULT_GAME_PORT, type ClientMessage, type OnlineChatLine, type OnlineError, type OnlineErrorCode, type OnlineLobbyStatus,
  type OnlineManualProposal, type OnlinePlayerStatus, type OnlineReplayStatus, type OnlineStatus, type ServerMessage,
} from './api';
import { checkClientAction, parseClientMessage, parseGameAddress } from './messages';
import { GuestRecording, type OnlineLibrary } from './guestRecording';
import type { OnlineReplayStore } from './replays';
import { gameCapture, type BugCapture } from '../table/bugs';

/** How the bridge makes games: packages/net over UDP by default; tests pass in-memory ones (net's MemoryTransport). */
export interface OnlineBackends {
  startHost(o: HostOptions): Promise<GameHost>;
  joinGuest(o: GuestOptions): Promise<GameGuest>;
  startLobbyHost?(o: LobbyHostOptions): Promise<LobbyHost>;
  joinLobbyGuest?(o: LobbyGuestOptions): Promise<LobbyGuest>;
}

export interface BridgeOptions {
  /** The host's card data (the server's card index). Rejects when there is none: hosting then answers 'noCardData'. */
  cards: () => Promise<CardSource>;
  backends: OnlineBackends;
  /** Address the host's UDP socket binds (default 0.0.0.0: every interface, so a guest can reach it through port forwarding). */
  bindAddress?: string;
  /** Link timings (tests). */
  link?: Partial<LinkOptions>;
  /** RPL-3: where the host's game records are written (online/replays.ts); null or absent: none are kept. */
  replays?: OnlineReplayStore | null;
  /** RPL-3: this server's app, which the guests' copies of a shared game record (packages/net HostOptions.replay.app). */
  app?: ReplayApp;
  /**
   * RPL-3: where the replays of online games go for a page without a library of its own (`library` on host or join): the host's record
   * once the game is over (again after a later choice, and once settled, when the store lets it go), a guest's recording (online/guestRecording.ts).
   */
  library?: OnlineLibrary | null;
  /** RPL-3: the folder of the guests' recordings for `library` (http.ts: `replays/online-guest`); null or absent: kept in memory only. */
  guestRecordings?: string | null;
  /**
   * Joining: how long the browser socket may stay closed before the host is told this player's game screen is away (default SCREEN_AWAY_MS); a reload
   * reopens it well within.
   */
  screenAwayMs?: number;
}

/** Joining: a closed browser socket counts as the player's screen being away after this long (a reload comes back sooner). */
export const SCREEN_AWAY_MS = 5000;

const NO_APP: ReplayApp = { version: '0.0.0', commit: null };

/** One browser socket, as the bridge sees it. */
export interface ClientPort {
  send(m: ServerMessage): void;
  close(code: number, reason: string): void;
}

/** What a socket hands the bridge. */
export interface ClientHandle {
  /** A text frame from the browser. */
  message(text: string | Buffer): void;
  /** The socket closed. */
  closed(): void;
}

type Game =
  | { role: 'host'; host: GameHost }
  | { role: 'guest'; guest: GameGuest }
  | { role: 'lobbyHost'; host: LobbyHost }
  | { role: 'lobbyGuest'; guest: LobbyGuest };

/** A guest's close reason in words: the guest's link says "host left: <the host's reason>", which names the host twice ("host left: the host left the game"). */
export const plainClosedReason = (reason: string): string => {
  const m = /^host left:\s*(.*)$/.exec(reason);
  return !m ? reason : !m[1] ? 'the host left the game' : /host/i.test(m[1]) ? m[1] : `the host left (${m[1]})`;
};
const errorOf = (code: OnlineErrorCode, message: string, more: Omit<OnlineError, 'code' | 'message'> = {}): OnlineError => ({ code, message, ...more });

export class OnlineBridge {
  private client: ClientPort | null = null;
  /** The socket a command came from, while it runs (across its awaits): its reply goes there only. */
  private readonly asker = new AsyncLocalStorage<ClientPort>();
  private status: OnlineStatus = { role: 'none', phase: 'idle', warnings: [] };
  private game: Game | null = null;
  /** The last view message, for a new socket (and the guest's view between reconnections). */
  private lastView: Extract<ServerMessage, { t: 'view' }> | null = null;
  private proposal: OnlineManualProposal | null = null;
  /** M12F: the table's chat of this game (the last CHAT_HISTORY_LINES lines), resent to a new socket so a reloaded page keeps it. */
  private chatLog: OnlineChatLine[] = [];
  /** RPL-3: a guest: the game the host shared (gzip, base64), resent to a new socket. */
  private replayData: string | null = null;
  /** RPL-3: a guest's recording for the library (`library` on join). */
  private recording: GuestRecording | null = null;
  /** The leave under way (its concession is awaited before the game is left). */
  private leaving: Promise<void> | null = null;
  /** Stops the computer players of the lobby game running here. */
  private computers: (() => void)[] = [];
  /** RPL-3: the host's record goes to the library (`library` on host). */
  private hostLibrary = false;
  private hostSaving: Promise<void> = Promise.resolve();
  /** Bumped by every new game and every leave: events of an older game are ignored. */
  private generation = 0;
  private shut = false;
  /** Joining: the timer that tells the host this player's screen is away, while no browser socket is open. */
  private awayTimer: NodeJS.Timeout | null = null;

  constructor(private readonly o: BridgeOptions) {}

  /** The current status (tests, diagnostics). */
  get current(): OnlineStatus {
    return this.status;
  }

  /** RPL-3: whether the game of the record `id` is still running here (hosted by this server, not over): its replay is not ready yet. */
  running(id: string): boolean {
    const g = this.game;
    return g?.role === 'host' && g.host.replayId === id && !g.host.isClosed && !g.host.state?.result;
  }

  /**
   * RPL-4 for the table channel's "Report a bug" during an online game (table/api.ts ONLINE_TABLE): the moment the report is
   * about. A guest's: its recording so far (what this player was shown; `library` on join). The host's: the game itself only once every player agreed
   * to show their cards (its record holds every hand, CR 400.2), else the view on screen as a recording of one frame. Null before a view.
   */
  bugCapture(app: ReplayApp): BugCapture | null {
    const shown = this.lastView;
    if (!shown) return null;
    const soFar = this.recording?.soFar() ?? null;
    const frames = soFar?.recording?.frames.length ?? 0;
    if (soFar && frames > 0) return { content: { replay: soFar, at: frames - 1, holds: 'recording' }, kind: 'recording', length: frames };
    const g = this.game;
    if (g?.role === 'host' && this.o.replays) {
      const file = this.o.replays.file(g.host.replayId, this.o.app ?? NO_APP);
      const actions = file && file !== 'running' && !('problem' in file) && file.reveal.policy === 'all' ? file.play?.actions.length ?? 0 : 0;
      if (actions > 0 && file && file !== 'running' && !('problem' in file)) return { content: { replay: file, at: actions - 1, holds: 'game' }, kind: 'game', length: actions };
    }
    return gameCapture(null, {
      view: shown.view, events: shown.events, changes: shown.seq, mode: this.status.role === 'host' ? 'onlineHost' : 'onlineGuest', format: this.status.format ?? '',
      computers: [],
    }, app);
  }

  /** RPL-3: the replay id of the game open here (hosted or joined, until it is left or closed), or null. */
  openReplay(): string | null {
    const s = this.status;
    return s.phase !== 'idle' && s.phase !== 'closed' ? s.replay?.id ?? null : null;
  }

  /** A new browser socket. It replaces the one before (closed with `replacedCode`), and gets the status and the current view at once. */
  attach(port: ClientPort, replacedCode = 4001): ClientHandle {
    const old = this.client;
    this.client = port;
    if (old) {
      try {
        old.close(replacedCode, 'The game was opened in another tab or window.');
      } catch {
        // already closed
      }
    }
    this.screenBack();
    this.resend();
    return {
      message: (text) => {
        if (this.client !== port) return;
        void this.asker.run(port, () => this.onMessage(text)).catch((e: unknown) => this.send({ t: 'notice', kind: 'hostError', text: `The server failed on a message: ${e instanceof Error ? e.message : String(e)}` }));
      },
      closed: () => {
        if (this.client !== port) return;
        this.client = null;
        this.screenGone();
      },
    };
  }

  /** Server shutdown: leave the game (the other side gets a bye). */
  async close(): Promise<void> {
    this.shut = true;
    this.screenBack();
    await this.leave('the player\'s FreeMTG server stopped');
    this.client = null;
  }

  /**
   * Joining: the browser socket closed (its tab or window closed, or a reload): once it has stayed closed for `screenAwayMs` the host is told this
   * player's screen is away, so the other player is not left waiting without a word while this server keeps the link up.
   */
  private screenGone(): void {
    if (this.awayTimer || this.shut) return;
    this.awayTimer = setTimeout(() => {
      this.awayTimer = null;
      const g = this.game;
      if (!this.client && !this.shut && g?.role === 'guest') g.guest.setScreenAway(true);
    }, this.o.screenAwayMs ?? SCREEN_AWAY_MS);
    this.awayTimer.unref?.();
  }

  /** Joining: a browser socket is open again: the host hears the screen is back if it was told it was away. */
  private screenBack(): void {
    if (this.awayTimer) clearTimeout(this.awayTimer);
    this.awayTimer = null;
    const g = this.game;
    if (g?.role === 'guest') g.guest.setScreenAway(false);
  }

  // ---- browser messages

  private async onMessage(text: string | Buffer): Promise<void> {
    const p = parseClientMessage(text);
    if (!p.ok) {
      if (p.id !== undefined) this.reply(p.id, errorOf('badMessage', `Message rejected: ${p.error}`));
      else this.send({ t: 'notice', kind: 'hostError', text: `Message rejected: ${p.error}` });
      return;
    }
    const m = p.message;
    try {
      await this.run(m);
    } catch (e) {
      this.reply(m.id, errorOf('engineError', `The server failed on this command: ${e instanceof Error ? e.message : String(e)}`));
    }
  }

  private async run(m: ClientMessage): Promise<void> {
    switch (m.t) {
      case 'status':
        this.resend();
        return this.ok(m.id);
      case 'host':
        return this.host(m);
      case 'hostLobby':
        return this.hostLobby(m);
      case 'join':
        return this.join(m);
      case 'joinLobby':
        return this.joinLobby(m);
      case 'lobbyConfig': {
        const g = this.game;
        if (g?.role !== 'lobbyHost') return this.reply(m.id, errorOf('notAllowed', 'Only the lobby host can change game settings.'));
        const r = await g.host.setConfig({ ...(m.format !== undefined ? { format: m.format } : {}), ...(m.maxPlayers !== undefined ? { maxPlayers: m.maxPlayers } : {}) });
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('illegalAction', r.error));
      }
      case 'lobbyAddComputer': {
        const g = this.game;
        if (g?.role !== 'lobbyHost') return this.reply(m.id, errorOf('notAllowed', 'Only the lobby host can add computer players.'));
        const r = g.host.addComputer();
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('gameFull', r.error));
      }
      case 'lobbyRemoveComputer': {
        const g = this.game;
        if (g?.role !== 'lobbyHost') return this.reply(m.id, errorOf('notAllowed', 'Only the lobby host can remove computer players.'));
        const r = g.host.removeComputer(m.memberId);
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('illegalAction', r.error));
      }
      case 'lobbyDeck': {
        const g = this.game;
        if (g?.role === 'lobbyHost' && m.memberId !== undefined) {
          const r = await g.host.setComputerDeck(m.memberId, m.deck, m.deckName);
          return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('illegalAction', r.error));
        }
        if (g?.role === 'lobbyHost') {
          const r = await g.host.setHostDeck(m.deck, m.deckName);
          return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('illegalAction', r.error));
        }
        if (g?.role === 'lobbyGuest') {
          g.guest.setDeck(m.deck, m.deckName);
          return this.ok(m.id);
        }
        return this.reply(m.id, errorOf('noGame', 'You are not in a lobby.'));
      }
      case 'lobbyRole': {
        const g = this.game;
        if (g?.role === 'lobbyHost') {
          const r = g.host.setMemberRole(m.memberId ?? g.host.hostMemberId, m.role);
          return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('gameFull', r.error));
        }
        if (g?.role === 'lobbyGuest') {
          g.guest.setRole(m.role);
          return this.ok(m.id);
        }
        return this.reply(m.id, errorOf('noGame', 'You are not in a lobby.'));
      }
      case 'lobbyStart': {
        const g = this.game;
        if (g?.role !== 'lobbyHost') return this.reply(m.id, errorOf('notAllowed', 'Only the lobby host can start the game.'));
        const r = await g.host.startGame();
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('illegalAction', r.error));
      }
      case 'lobbyReturn': {
        const g = this.game;
        if (g?.role !== 'lobbyHost') return this.reply(m.id, errorOf('notAllowed', 'Only the lobby host can return everyone to the lobby.'));
        const r = g.host.returnToLobby();
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf('illegalAction', r.error));
      }
      case 'act':
        return this.act(m);
      case 'manual': {
        const g = this.game;
        // M12-5a: in a 3-4 player game every player answers every other player's proposal; the host's engine applies it when all agreed.
        // a two-player guest answers the host's proposals the same way.
        if (g?.role === 'guest') {
          if (g.guest.proposal?.id !== m.proposal) return this.reply(m.id, errorOf('manualRejected', 'There is no such proposal (it was answered or withdrawn).'));
          if (!g.guest.vote(m.proposal, m.accept, m.reason)) return this.reply(m.id, errorOf('disconnected', 'Not connected to the host.'));
          return this.ok(m.id);
        }
        if (g?.role !== 'host') return this.reply(m.id, errorOf('notAllowed', 'Only the host answers manual adjustments.'));
        // A two-player host answering the guest's proposal: milestone 9's manualClosed without an outcome (a proposal with `waiting` is the host's own).
        const duel = g.host.seats <= 2 && this.proposal?.id === m.proposal && this.proposal.waiting === undefined;
        const r = g.host.answerManual(m.proposal, m.accept, m.reason);
        if (duel && this.proposal?.id === m.proposal) this.closeProposal();
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf(r.error.code ?? 'illegalAction', r.error.message, { rules: r.error.rules }));
      }
      case 'forfeit': {
        const g = this.game;
        if (g?.role !== 'host') return this.reply(m.id, errorOf('notAllowed', 'Only the host can end the game for a guest that left.'));
        const r = g.host.forfeitGuest(m.player);
        return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf(r.error.code ?? 'illegalAction', r.error.message, { rules: r.error.rules }));
      }
      case 'replayConsent': {
        // RPL-3: this player's "Show my cards in replays" (the host keeps every player's last choice; once the game was shared it is final).
        const g = this.game;
        if (!g) return this.reply(m.id, errorOf('noGame', 'There is no game to choose for.'));
        if (g.role === 'host') g.host.setReplayConsent(m.agree);
        else if (g.role === 'guest') {
          // A guest's choice is the host's only once it was sent: with the link down it waits (`pending`, sent on the reconnection) and the status
          // keeps the choice the host has, which a game ending meanwhile counts.
          const sent = g.guest.setReplayConsent(m.agree);
          const r = this.status.replay;
          if (r && !r.shared) this.patch(this.generation, { replay: sent || m.agree === r.agree ? { ...settled(r), agree: m.agree } : { ...r, pending: m.agree } });
        }
        return this.ok(m.id);
      }
      case 'chat': {
        const g = this.game;
        if (!g) return this.reply(m.id, errorOf('noGame', 'There is no game to chat in.'));
        if (g.role === 'host') g.host.chat(m.text);
        else if (g.role === 'guest') g.guest.chat(m.text);
        else if (g.role === 'lobbyHost') g.host.chat(m.text);
        else g.guest.chat(m.text);
        this.remember({ text: cleanText(m.text).slice(0, 500), mine: true }); // as net sends it (game/host.ts, game/guest.ts)
        return this.ok(m.id);
      }
      case 'leave': {
        // M12-5a: the host of a running 3-4 player game concedes and keeps serving it for the others (`spectating`).
        const g = this.game;
        if (g?.role === 'host' && g.host.seats > 2 && this.status.phase === 'playing' && g.host.state && !g.host.state.result) {
          const r = g.host.leave();
          if (r.ok) {
            // M12 gaps: a concession that ended the game (one other player left, CR 104.2a) is game over (`gameOver` set the phase), not spectating
            if (g.host.spectating) this.patch(this.generation, { phase: 'spectating' });
            return this.ok(m.id);
          }
        }
        const reason = g?.role === 'host' && g.host.spectating && !g.host.state?.result ? 'the host stopped running the game (it ends without a result)'
          : g?.role === 'host' ? 'the host left the game'
          : g?.role === 'lobbyHost' ? 'the host closed the lobby'
          : g?.role === 'lobbyGuest' ? 'left the lobby'
          : 'the guest left the game';
        await this.leave(reason, true);
        this.resend();
        return this.ok(m.id);
      }
    }
  }

  private busy(id: number): boolean {
    if (this.shut) {
      this.reply(id, errorOf('closed', 'The server is stopping.'));
      return true;
    }
    if (this.status.phase === 'idle' || this.status.phase === 'closed') return false;
    this.reply(id, errorOf('busy', 'A game is open already: leave it first.'));
    return true;
  }

  private async host(m: Extract<ClientMessage, { t: 'host' }>): Promise<void> {
    if (this.busy(m.id)) return;
    const gen = this.reset({ role: 'host', phase: 'starting', me: 'p1', warnings: [], ...(m.format ? { format: m.format } : {}) });
    let cards: CardSource;
    try {
      cards = await this.o.cards();
    } catch (e) {
      this.setStatus(gen, { role: 'none', phase: 'idle', warnings: [] });
      return this.reply(m.id, errorOf('noCardData', `Hosting needs the local card data: ${e instanceof Error ? e.message : String(e)}`));
    }
    let host: GameHost;
    try {
      host = await this.o.backends.startHost({
        name: m.name, deck: m.deck, cards, ...(m.format ? { format: m.format } : {}), port: m.port ?? DEFAULT_GAME_PORT, address: this.o.bindAddress ?? '0.0.0.0',
        ...(this.o.link ? { link: this.o.link } : {}), ...(m.seats ? { seats: m.seats } : {}), ...(this.o.app ? { replay: { app: this.o.app } } : {}),
      });
    } catch (e) {
      this.setStatus(gen, { role: 'none', phase: 'idle', warnings: [] });
      return this.reply(m.id, failure(e, m.port ?? DEFAULT_GAME_PORT));
    }
    if (gen !== this.generation) {
      await host.close('the host left the game');
      return this.reply(m.id, errorOf('closed', 'The game was left while it was starting.'));
    }
    this.game = { role: 'host', host };
    this.hostLibrary = m.library === true && !!this.o.library && !!this.o.replays;
    this.wireHost(host, gen);
    const replay = { id: host.replayId, agree: false, agreed: [], shared: false };
    if (host.seats > 2) {
      this.setStatus(gen, {
        role: 'host', phase: 'waiting', me: host.player, format: host.format, code: host.code, port: host.port, warnings: [...host.warnings], ...this.hostTable(host),
        replay,
      });
    } else {
      this.setStatus(gen, {
        role: 'host', phase: 'waiting', me: host.player, format: host.format, code: host.code, port: host.port, opponentConnected: false, warnings: [...host.warnings], replay,
      });
    }
    this.ok(m.id);
  }

  /** M12-5a: the host's view of a 3-4 player table: seats, one code per guest seat (and whether it is spent), the players with links and drop clocks. */
  private hostTable(h: GameHost): Pick<OnlineStatus, 'seats' | 'codes' | 'players'> {
    const now = Date.now();
    const table = h.players();
    const players = table.map((p): OnlinePlayerStatus => ({
      id: p.id, name: p.name, connected: p.connected, seat: p.seat, taken: p.taken, ...(p.left ? { left: true } : {}),
      ...(p.forfeitInMs !== undefined ? { forfeitAt: now + p.forfeitInMs } : {}), ...(p.away ? { away: true } : {}),
    }));
    const codes = h.codes.map((c) => ({ seat: c.seat, player: c.player, code: c.code, taken: table.find((p) => p.seat === c.seat)?.taken === true }));
    return { seats: h.seats as 3 | 4, codes, players };
  }

  /** M12-5a: a guest's view of a 3-4 player table. */
  private guestTable(g: GameGuest): Pick<OnlineStatus, 'seats' | 'seat' | 'players'> {
    const players = g.players.map((p): OnlinePlayerStatus => ({
      id: p.id, name: p.name, connected: p.connected, seat: p.seat, taken: true, ...(p.left ? { left: true } : {}), ...(p.forfeitAt !== undefined ? { forfeitAt: p.forfeitAt } : {}),
      ...(p.away ? { away: true } : {}),
    }));
    return { seats: g.seats as 3 | 4, ...(g.seat !== null ? { seat: g.seat } : {}), players };
  }

  private async join(m: Extract<ClientMessage, { t: 'join' }>): Promise<void> {
    if (this.busy(m.id)) return;
    const addr = parseGameAddress(m.address);
    if (addr.error !== undefined) return this.reply(m.id, errorOf('badMessage', addr.error));
    const gen = this.reset({ role: 'guest', phase: 'joining', address: m.address, warnings: [] });
    let guest: GameGuest;
    try {
      guest = await this.o.backends.joinGuest({ host: addr.host, port: addr.port, code: m.code, name: m.name, deck: m.deck, ...(this.o.link ? { link: this.o.link } : {}) });
    } catch (e) {
      this.setStatus(gen, { role: 'none', phase: 'idle', warnings: [] });
      return this.reply(m.id, failure(e, addr.port));
    }
    if (gen !== this.generation) {
      await guest.close('the guest left the game');
      return this.reply(m.id, errorOf('closed', 'The game was left while joining.'));
    }
    this.game = { role: 'guest', guest };
    // RPL-3: the id this player's page keeps the game's replay under (the same for every page of this game).
    const replay = { id: newReplayId(), agree: false, shared: false };
    if (m.library && this.o.library) {
      this.recording = new GuestRecording({
        dir: this.o.guestRecordings ?? null, id: replay.id, me: guest.player, format: guest.format, app: this.o.app ?? NO_APP, library: this.o.library,
        saved: () => this.savedReplay(gen, replay.id),
      });
    }
    this.wireGuest(guest, gen);
    const over = guest.view?.result;
    if (guest.seats > 2) {
      // M12-5a: a 3-4 player game: the lobby until every seat is taken, then the table.
      this.setStatus(gen, {
        role: 'guest', phase: over ? 'over' : guest.started ? 'playing' : 'waiting', me: guest.player, format: guest.format, address: m.address,
        warnings: [...guest.warnings], ...this.guestTable(guest), ...(over ? { result: over } : {}), replay,
      });
    } else {
      this.setStatus(gen, {
        role: 'guest', phase: over ? 'over' : 'playing', me: guest.player, opponent: guest.opponent.name, opponentConnected: guest.connected, format: guest.format,
        address: m.address, warnings: [...guest.warnings], ...(over ? { result: over } : {}), replay,
      });
    }
    // A view that arrived with the welcome, before the listener was on (the guest's join resolves after the welcome is handled).
    if (guest.view) this.view(gen, guest.view, [], guest.legal, guest.seq);
    if (guest.replayData !== null) this.replayIn(gen, guest.replayData);
    this.ok(m.id);
  }

  private async act(m: Extract<ClientMessage, { t: 'act' }>): Promise<void> {
    const g = this.game;
    if (!g) return this.reply(m.id, errorOf('noGame', 'There is no game.'));
    if (g.role === 'host') {
      const h = g.host;
      if (!h.started) return this.reply(m.id, errorOf('notStarted', h.seats > 2 ? 'The game starts when every seat is taken.' : 'The game starts when the guest joins.'));
      const refused = checkClientAction(m.action, h.player, h.view(), h.legal());
      if (refused) return this.reply(m.id, refused);
      const r = h.act(m.action);
      return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf(r.error.code ?? 'illegalAction', r.error.message, { rules: r.error.rules }));
    }
    if (g.role === 'lobbyHost') {
      const h = g.host;
      const me = h.hostPlayerId;
      if (!me) return this.reply(m.id, errorOf('notAllowed', 'You are spectating this game.'));
      const refused = checkClientAction(m.action, me, h.hostView(), h.hostLegal());
      if (refused) return this.reply(m.id, refused);
      const r = h.act(m.action);
      return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf(r.error.code ?? 'illegalAction', r.error.message, { rules: r.error.rules }));
    }
    if (g.role === 'lobbyGuest') {
      const guest = g.guest;
      const me = guest.player;
      if (!me) return this.reply(m.id, errorOf('notAllowed', 'You are spectating this game.'));
      const refused = checkClientAction(m.action, me, guest.view, guest.legal);
      if (refused) return this.reply(m.id, refused);
      const r = await guest.act(m.action);
      return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf(r.error.code, r.error.message, { rules: r.error.rules }));
    }
    const guest = g.guest;
    const refused = checkClientAction(m.action, guest.player, guest.view, guest.legal);
    if (refused) return this.reply(m.id, refused);
    const r = await guest.act(m.action);
    return r.ok ? this.ok(m.id) : this.reply(m.id, errorOf(r.error.code, r.error.message, { rules: r.error.rules }));
  }

  private async hostLobby(m: Extract<ClientMessage, { t: 'hostLobby' }>): Promise<void> {
    if (this.busy(m.id)) return;
    const gen = this.reset({ role: 'host', phase: 'starting', warnings: [], ...(m.format ? { format: m.format } : {}) });
    let cards: CardSource;
    try {
      cards = await this.o.cards();
    } catch (e) {
      this.setStatus(gen, { role: 'none', phase: 'idle', warnings: [] });
      return this.reply(m.id, errorOf('noCardData', `Hosting needs the local card data: ${e instanceof Error ? e.message : String(e)}`));
    }
    let host: LobbyHost;
    try {
      const start = this.o.backends.startLobbyHost ?? ((opts: LobbyHostOptions) => LobbyHostImpl.start(opts));
      host = await start({
        name: m.name,
        cards,
        ...(m.format ? { format: m.format } : {}),
        ...(m.maxPlayers ? { maxPlayers: m.maxPlayers } : {}),
        stops: { computer: AI_STOPS },
        port: m.port ?? DEFAULT_GAME_PORT,
        address: this.o.bindAddress ?? '0.0.0.0',
        ...(this.o.link ? { link: this.o.link } : {}),
      });
    } catch (e) {
      this.setStatus(gen, { role: 'none', phase: 'idle', warnings: [] });
      return this.reply(m.id, failure(e, m.port ?? DEFAULT_GAME_PORT));
    }
    if (gen !== this.generation) {
      await host.close('the host closed the lobby');
      return this.reply(m.id, errorOf('closed', 'The lobby was closed while starting.'));
    }
    this.game = { role: 'lobbyHost', host };
    this.wireLobbyHost(host, gen);
    this.setStatus(gen, this.buildLobbyStatus('host', host.lobbySnapshot(), host.hostMemberId, { port: host.port }));
    this.ok(m.id);
  }

  private async joinLobby(m: Extract<ClientMessage, { t: 'joinLobby' }>): Promise<void> {
    if (this.busy(m.id)) return;
    const addr = parseGameAddress(m.address);
    if (addr.error !== undefined) return this.reply(m.id, errorOf('badMessage', addr.error));
    const gen = this.reset({ role: 'guest', phase: 'joining', address: m.address, warnings: [] });
    let guest: LobbyGuest;
    try {
      const join = this.o.backends.joinLobbyGuest ?? ((opts: LobbyGuestOptions) => LobbyGuestImpl.join(opts));
      guest = await join({
        host: addr.host,
        port: addr.port,
        name: m.name,
        ...(this.o.link ? { link: this.o.link } : {}),
      });
    } catch (e) {
      this.setStatus(gen, { role: 'none', phase: 'idle', warnings: [] });
      return this.reply(m.id, failure(e, addr.port));
    }
    if (gen !== this.generation) {
      await guest.leave('left while joining');
      return this.reply(m.id, errorOf('closed', 'The lobby was left while joining.'));
    }
    this.game = { role: 'lobbyGuest', guest };
    this.wireLobbyGuest(guest, gen, m.address);
    if (guest.lobby) {
      this.setStatus(gen, this.buildLobbyStatus('guest', guest.lobby, guest.memberId, { address: m.address, warnings: [...guest.warnings] }));
    } else {
      this.setStatus(gen, {
        role: 'guest',
        phase: 'waiting',
        address: m.address,
        warnings: [...guest.warnings],
      });
    }
    if (guest.view) this.view(gen, guest.view, [], guest.legal, guest.seq);
    this.ok(m.id);
  }

  private buildLobbyStatus(
    role: 'host' | 'guest',
    snap: LobbyStateMessage,
    youId: string,
    extra: { port?: number; address?: string; warnings?: string[]; result?: OnlineStatus['result'] },
  ): OnlineStatus {
    const meMember = snap.members.find((m) => m.id === youId);
    const me = meMember?.playerId;
    const isSpectator = meMember?.role === 'spectator' || (snap.phase !== 'lobby' && !me);
    const phase: OnlineStatus['phase'] = snap.phase === 'lobby' ? 'waiting' : snap.phase === 'over' ? 'over' : isSpectator ? 'spectating' : 'playing';
    const seatedPlayers: OnlinePlayerStatus[] = snap.phase === 'lobby'
      ? []
      : snap.members
          .filter((m) => m.playerId !== undefined)
          .sort((a, b) => (a.seat ?? 99) - (b.seat ?? 99))
          .map((m) => ({
            id: m.playerId!,
            name: m.name,
            connected: m.connected,
            ...(m.seat !== undefined ? { seat: m.seat } : {}),
            taken: true,
          }));
    const lobby: OnlineLobbyStatus = {
      format: snap.format,
      maxPlayers: snap.maxPlayers,
      phase: snap.phase,
      youId,
      members: snap.members.map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        isHost: m.isHost === true,
        computer: m.computer === true,
        connected: m.connected,
        ...(m.deckName !== undefined ? { deckName: m.deckName } : {}),
        deckReady: m.deckReady,
        ...(m.deckError !== undefined ? { deckError: m.deckError } : {}),
        ...(m.playerId !== undefined ? { playerId: m.playerId } : {}),
      })),
    };
    return {
      role,
      phase,
      ...(me ? { me } : {}),
      ...(isSpectator ? { spectator: true } : {}),
      format: snap.format,
      ...(extra.port !== undefined ? { port: extra.port } : {}),
      ...(extra.address !== undefined ? { address: extra.address } : {}),
      ...(seatedPlayers.length > 0 ? { players: seatedPlayers } : {}),
      ...(extra.result ? { result: extra.result } : {}),
      warnings: extra.warnings ?? this.status.warnings,
      lobby,
    };
  }

  private wireLobbyHost(h: LobbyHost, gen: number): void {
    const live = () => gen === this.generation;
    h.on('lobby', (snap) => {
      if (!live()) return;
      if (snap.phase === 'lobby') {
        this.lastView = null;
        this.stopComputers();
      }
      this.setStatus(gen, this.buildLobbyStatus('host', snap, h.hostMemberId, { port: h.port, result: h.state?.result ?? undefined }));
    });
    h.on('started', () => {
      if (live()) this.startComputers(h, gen);
    });
    h.on('view', (view, events) => {
      if (live()) this.view(gen, view, events, h.hostLegal(), h.currentSeq);
    });
    h.on('chat', (text, from, senderName) => {
      if (live()) this.chatIn(text, from, senderName);
    });
    h.on('gameOver', (result) => {
      if (live()) this.setStatus(gen, this.buildLobbyStatus('host', h.lobbySnapshot(), h.hostMemberId, { port: h.port, result }));
    });
  }

  /** The computer players of the game the lobby host just started: each answers its own seat's decisions with its own view (CR 400.2). */
  private startComputers(h: LobbyHost, gen: number): void {
    this.stopComputers();
    const seed = `${h.port}:${Date.now()}`;
    for (const player of h.computerPlayers) {
      let shown: { seq: number; view: GameView } | null = null;
      const seat = {
        view: (): GameView => {
          const state = h.state;
          if (state && (shown === null || shown.seq !== h.currentSeq)) shown = { seq: h.currentSeq, view: viewFor(state, player) };
          return shown!.view;
        },
        act: async (a: Parameters<LobbyHost['actAs']>[1]) => h.actAs(player, a),
        subscribe: (listener: () => void) => h.on('view', () => listener()),
      };
      this.computers.push(
        runComputer(seat, {
          delayMs: computerDelayMs('normal'),
          seed: `${seed}:${player}`,
          position: () => (h.state ? repeatSummary(h.state) : ''),
          onStuck: (text) => {
            if (text && gen === this.generation) this.send({ t: 'notice', kind: 'hostError', text });
          },
        }),
      );
    }
  }

  private stopComputers(): void {
    for (const stop of this.computers.splice(0)) stop();
  }

  private wireLobbyGuest(g: LobbyGuest, gen: number, address: string): void {
    const live = () => gen === this.generation;
    g.on('lobby', (snap) => {
      if (!live()) return;
      if (snap.phase === 'lobby') this.lastView = null;
      this.setStatus(gen, this.buildLobbyStatus('guest', snap, g.memberId, { address, warnings: [...g.warnings], result: g.view?.result ?? undefined }));
    });
    g.on('view', (view, events) => {
      if (!live()) return;
      this.view(gen, view, events, g.legal, g.seq);
      if (view.result && this.status.phase !== 'over') {
        this.patch(gen, { phase: 'over', result: view.result });
      }
    });
    g.on('chat', (text, from, senderName) => {
      if (live()) this.chatIn(text, from, senderName);
    });
    g.on('error', (e) => {
      if (live() && e.ref === undefined) this.send({ t: 'notice', kind: 'hostError', text: `The host: ${e.message}` });
    });
    g.on('disconnected', (reason) => {
      if (!live()) return;
      this.patch(gen, { phase: 'reconnecting' });
      this.send({ t: 'notice', kind: 'opponentDropped', text: `The link to the host dropped (${reason}); reconnecting...` });
    });
    g.on('reconnected', () => {
      if (!live()) return;
      if (g.lobby) this.setStatus(gen, this.buildLobbyStatus('guest', g.lobby, g.memberId, { address, warnings: [...g.warnings] }));
      this.send({ t: 'notice', kind: 'opponentBack', text: 'Reconnected to the host.' });
    });
    g.on('closed', (reason) => {
      if (!live()) return;
      this.game = null;
      this.patch(gen, { phase: 'closed', closedReason: reason });
      this.send({ t: 'notice', kind: 'opponentLeft', text: `The lobby closed: ${plainClosedReason(reason)}.` });
    });
  }

  /**
   * Close the game, if any (a bye to the other side), and go back to idle. `concede` (the player chose Leave): a game that is still running is conceded
   * first through the engine's concede action (CR 104.3a: a player may concede at any time, and leaving a game in progress is a concession), so the
   * other side sees that it won and why before the bye arrives, instead of a dropped link it waits on. A server that stops does not concede for its
   * player (`close`); the other side then hears a bye without a result (the host can end the game with Forfeit).
   */
  private leave(reason: string, concede = false): Promise<void> {
    // One leave at a time: a second one (a second click, the server stopping) while the concession is awaited waits for the first.
    if (this.leaving) return this.leaving;
    const done = this.leaveNow(reason, concede).finally(() => {
      if (this.leaving === done) this.leaving = null;
    });
    this.leaving = done;
    return done;
  }

  private async leaveNow(reason: string, concede: boolean): Promise<void> {
    const g = this.game;
    const recording = this.recording;
    const hostLibrary = this.hostLibrary;
    this.recording = null;
    // The concession comes first, while the page still follows this game: its view with the result (CR 104.3a) reaches the page, whose own
    // recording then ends with the game it saw end, not as an unfinished one.
    if (concede && g?.role === 'host' && concedeAsHost(g.host)) reason = `${reason} and conceded (CR 104.3a)`;
    else if (concede && g?.role === 'guest' && (await concedeAsGuest(g.guest))) reason = `${reason} and conceded (CR 104.3a)`;
    else if (concede && g?.role === 'lobbyHost' && g.host.hostPlayerId && stillPlaying(g.host.hostView(), g.host.hostPlayerId)) {
      g.host.act({ type: 'concede', player: g.host.hostPlayerId });
    } else if (concede && g?.role === 'lobbyGuest' && g.guest.connected && g.guest.player && stillPlaying(g.guest.view, g.guest.player)) {
      await Promise.race([g.guest.act({ type: 'concede', player: g.guest.player }), new Promise((r) => setTimeout(r, LEAVE_CONCEDE_MS))]);
    }
    this.reset({ role: 'none', phase: 'idle', warnings: [] });
    if (g?.role === 'host') {
      // RPL-3: its record is complete (the concession's line included): kept no longer than its page needs it (online/replays.ts `settle`).
      this.o.replays?.settle(g.host.replayId);
      await g.host.close(reason);
      if (hostLibrary) await this.keepHostRecord(g.host.replayId, -1, true);
    } else if (g?.role === 'guest') {
      // RPL-3: the view with the concession is the recording's last frame (its events came while the game was being left).
      if (g.guest.view) recording?.shown(g.guest.seq, g.guest.view, []);
      await g.guest.close(reason);
    } else if (g?.role === 'lobbyHost') {
      await g.host.close(reason);
    } else if (g?.role === 'lobbyGuest') {
      await g.guest.leave(reason);
    }
    await recording?.close();
  }

  /**
   * RPL-3 (`library` on host): the host's record as a replay in this server's library, once the game is over, again after a later choice, and once
   * the game is settled (closed or shared, `settled`), when the store lets the record go. One at a time, in order; a failure is logged.
   */
  private keepHostRecord(id: string, gen: number, settled: boolean): Promise<void> {
    const store = this.o.replays;
    const library = this.o.library;
    if (!store || !library) return Promise.resolve();
    this.hostSaving = this.hostSaving.then(async () => {
      const file = store.file(id, this.o.app ?? NO_APP);
      if (file === null || file === 'running') return;
      if ('problem' in file) throw new Error(file.problem);
      await library.add(file);
      if (settled) store.remove(id);
      this.savedReplay(gen, id);
    }).catch((e: unknown) => console.error(`[online] the game's replay could not be kept: ${e instanceof Error ? e.message : String(e)}`));
    return this.hostSaving;
  }

  /** RPL-3: the replay `id` is in the library (the status says it). */
  private savedReplay(gen: number, id: string): void {
    const r = this.status.replay;
    if (gen === this.generation && r?.id === id && !r.saved) this.patch(gen, { replay: { ...r, saved: true } });
  }

  // ---- game events

  /**
   * RPL-3: the host's replay: its record goes to this server's data directory line by line (whatever the browser does: a game the page left keeps
   * its end), from its start with the choices made in the lobby (the store writes nothing before), and the status follows every player's choice and
   * the sharing. Once the game is shared (or closed, `leave`) its choices are final and the store keeps the record no longer than its page needs it.
   */
  private wireHostReplays(h: GameHost, gen: number): void {
    const store = this.o.replays;
    const library = this.hostLibrary;
    if (store) {
      h.on('recordStart', (start, agreed) => store.begin(start, agreed, library));
      h.on('recordAction', (line) => store.append(h.replayId, line));
      h.on('recordEnd', (end) => {
        store.end(h.replayId, end);
        if (library) void this.keepHostRecord(h.replayId, gen, false);
      });
    }
    h.on('replayConsent', (agreed) => {
      store?.consent(h.replayId, agreed);
      const r = this.status.replay;
      if (gen === this.generation && r) this.patch(gen, { replay: { ...r, agree: agreed.includes(h.player), agreed: [...agreed] } });
      if (library && h.state?.result) void this.keepHostRecord(h.replayId, gen, false);
    });
    h.on('replayShared', (ok) => {
      store?.settle(h.replayId);
      const r = this.status.replay;
      if (gen === this.generation && r) this.patch(gen, { replay: { ...r, shared: ok, ...(ok ? {} : { tooLarge: true as const }) } });
      if (library) void this.keepHostRecord(h.replayId, gen, true);
    });
  }

  /** RPL-3: a guest's replay: the game the host shared, and a choice made while the link was down, which the reconnection sent. */
  private wireGuestReplays(g: GameGuest, gen: number): void {
    g.on('replayGame', (data) => this.replayIn(gen, data));
    g.on('reconnected', () => {
      const r = this.status.replay;
      if (gen === this.generation && r?.pending !== undefined && !r.shared) this.patch(gen, { replay: { ...settled(r), agree: r.pending } });
    });
  }

  /** RPL-3: the host shared the game (so every player agreed, this one too): kept for a new socket, and sent to the browser now. */
  private replayIn(gen: number, data: string): void {
    if (gen !== this.generation || this.replayData !== null) return;
    this.replayData = data;
    const r = this.status.replay;
    if (r) this.patch(gen, { replay: { ...settled(r), agree: true, shared: true } });
    this.send({ t: 'replayGame', data });
    void this.recording?.sharedGame(data).catch(() => undefined);
  }

  private wireHost(h: GameHost, gen: number): void {
    this.wireHostReplays(h, gen);
    if (h.seats > 2) return this.wireTableHost(h, gen);
    const live = () => gen === this.generation;
    h.on('view', (view, events) => {
      if (live()) this.view(gen, view, events, h.legal(), h.seq);
    });
    h.on('guestJoined', (name) => this.patch(gen, { phase: 'playing', opponent: name, opponentConnected: true }));
    h.on('guestLeft', (reason, final, bye) => {
      if (!live()) return;
      this.patch(gen, { opponentConnected: false, opponentAway: false });
      const name = this.status.opponent ?? 'The guest';
      const conceded = h.state?.players.find((p) => p.id === h.guestPlayer)?.conceded === true;
      // CL4: a guest that left on purpose (its bye) is not a dropped link: after its concession (CR 104.3a) the host has won and is told why; a bye
      // without one (its server stopped) leaves the host to end the game with Forfeit. Only a real drop waits for the guest to come back.
      if (final || bye) {
        const text = conceded ? `${name} left the game and conceded (CR 104.3a).`
          : h.state?.result ? leftFinishedGame(name)
          : final ? `The guest left (${reason}).`
          : `${name} left the game (${reason}). You can end it for them (Forfeit, CR 104.3a) or leave.`;
        this.send({ t: 'notice', kind: 'opponentLeft', text });
      } else {
        this.send({ t: 'notice', kind: 'opponentDropped', text: `The guest's link dropped (${reason}); waiting for them to come back.` });
      }
    });
    h.on('guestResumed', () => {
      if (!live()) return;
      this.patch(gen, { opponentConnected: true, opponentAway: false });
      this.send({ t: 'notice', kind: 'opponentBack', text: 'The guest is back.' });
    });
    // The guest's game screen closed while their FreeMTG keeps the link up (or opened again): the host may wait, end the game as their forfeit, or leave.
    h.on('guestScreen', (away) => {
      if (!live()) return;
      this.patch(gen, { opponentAway: away });
      const name = this.status.opponent ?? 'The guest';
      this.send(away
        ? { t: 'notice', kind: 'opponentDropped', text: `${name} closed their game screen; their FreeMTG is still linked.` }
        : { t: 'notice', kind: 'opponentBack', text: `${name} has the game open again.` });
    });
    h.on('rejected', (reason) => {
      if (live()) this.send({ t: 'notice', kind: 'refused', text: `Refused a connection: ${reason}` });
    });
    h.on('chat', (text) => {
      if (live()) this.chatIn(text);
    });
    h.on('manualProposal', (p) => {
      if (!live()) return;
      this.proposal = onlineProposal(p);
      this.sendProposal(this.proposal);
    });
    h.on('manualWithdrawn', (id) => {
      if (live() && this.proposal?.id === id) this.closeProposal();
    });
    // the host's own proposal waits for the guest (it has `player` and `waiting`), and its end is told with the outcome. The guest's
    // proposals keep milestone 9's messages (closed by the answer above or by manualWithdrawn).
    h.on('manualPending', (p) => {
      if (!live()) return;
      this.proposal = onlineProposal(p);
      this.sendProposal(this.proposal);
    });
    h.on('manualClosed', (id, outcome, by, reason) => {
      if (!live() || this.proposal?.id !== id || this.proposal.waiting === undefined) return;
      this.proposal = null;
      this.send({ t: 'manualClosed', proposal: id, outcome, ...(by !== undefined ? { by } : {}), ...(reason !== undefined ? { reason } : {}) });
    });
    h.on('gameOver', (result) => this.patch(gen, { phase: 'over', result }));
  }

  /** M12-5a: the host of a 3-4 player game (m12 design 6). */
  private wireTableHost(h: GameHost, gen: number): void {
    const live = () => gen === this.generation;
    h.on('view', (view, events) => {
      if (live()) this.view(gen, view, events, h.legal(), h.seq);
    });
    h.on('table', (players) => {
      if (!live()) return;
      this.patch(gen, this.hostTable(h));
      // The host left and kept serving the game: once it is over and every guest has gone, nobody needs this server's game any more.
      if (h.spectating && h.state?.result && players.every((p) => p.seat === 1 || !p.connected)) void this.leave('the game is over and every player has left');
    });
    h.on('start', () => this.patch(gen, { phase: 'playing', ...this.hostTable(h) }));
    h.on('notice', (kind, player, text) => {
      if (live()) this.send({ t: 'notice', kind: NOTICE_KIND[kind], text, player });
    });
    h.on('rejected', (reason) => {
      if (live()) this.send({ t: 'notice', kind: 'refused', text: `Refused a connection: ${reason}` });
    });
    h.on('chat', (text, from) => {
      if (live()) this.chatIn(text, from);
    });
    // Every player's proposals: another player's for the host to answer, the host's own with who is still to answer.
    const proposal = (p: ManualProposal) => {
      if (!live()) return;
      this.proposal = onlineProposal(p);
      this.sendProposal(this.proposal);
    };
    h.on('manualProposal', proposal);
    h.on('manualPending', proposal);
    h.on('manualClosed', (id, outcome, by, reason) => {
      if (!live() || this.proposal?.id !== id) return;
      this.proposal = null;
      this.send({ t: 'manualClosed', proposal: id, outcome, ...(by !== undefined ? { by } : {}), ...(reason !== undefined ? { reason } : {}) });
    });
    h.on('gameOver', (result) => this.patch(gen, { phase: 'over', result, ...this.hostTable(h) }));
  }

  /** M12-5a: a guest of a 3-4 player game (m12 design 6). */
  private wireTableGuest(g: GameGuest, gen: number): void {
    const live = () => gen === this.generation;
    g.on('view', (view, events) => {
      if (!live()) return;
      this.view(gen, view, events, g.legal, g.seq);
      if (view.result && this.status.phase !== 'over') this.patch(gen, { phase: 'over', result: view.result, ...this.guestTable(g) });
    });
    g.on('table', () => this.patch(gen, this.guestTable(g)));
    g.on('start', () => this.patch(gen, { phase: 'playing', ...this.guestTable(g) }));
    g.on('notice', (kind, player, text) => {
      if (live()) this.send({ t: 'notice', kind: NOTICE_KIND[kind], text, player });
    });
    g.on('error', (e) => {
      if (live() && e.ref === undefined) this.send({ t: 'notice', kind: 'hostError', text: `The host: ${e.message}` });
    });
    g.on('chat', (text, from) => {
      if (live()) this.chatIn(text, from);
    });
    g.on('manualProposal', (p) => {
      if (!live()) return;
      this.proposal = { id: p.id, sourceName: p.sourceName, text: p.text, lines: [...p.lines], player: p.player, waiting: [...p.waiting] };
      this.sendProposal(this.proposal);
    });
    g.on('manualClosed', (c) => {
      if (!live()) return;
      if (this.proposal?.id === c.proposal) this.proposal = null;
      this.send({ t: 'manualClosed', proposal: c.proposal, outcome: c.outcome, ...(c.by !== undefined ? { by: c.by } : {}), ...(c.reason !== undefined ? { reason: c.reason } : {}) });
    });
    g.on('disconnected', (reason) => {
      if (!live()) return;
      this.patch(gen, { phase: 'reconnecting' });
      this.send({ t: 'notice', kind: 'opponentDropped', text: `The link to the host dropped (${reason}); reconnecting...`, player: g.opponent.id });
    });
    g.on('reconnected', () => {
      if (!live()) return;
      this.patch(gen, { phase: g.view?.result ? 'over' : g.started ? 'playing' : 'waiting' });
      this.send({ t: 'notice', kind: 'opponentBack', text: 'Reconnected to the host.', player: g.opponent.id });
    });
    g.on('closed', (reason) => {
      if (!live()) return;
      this.game = null;
      this.closeRecording();
      this.patch(gen, { phase: 'closed', closedReason: reason });
      this.send({ t: 'notice', kind: 'opponentLeft', text: `The game is closed: ${plainClosedReason(reason)}.`, player: g.opponent.id });
    });
  }

  private wireGuest(g: GameGuest, gen: number): void {
    this.wireGuestReplays(g, gen);
    if (g.seats > 2) return this.wireTableGuest(g, gen);
    const live = () => gen === this.generation;
    g.on('view', (view, events) => {
      if (!live()) return;
      this.view(gen, view, events, g.legal, g.seq);
      if (view.result && this.status.phase !== 'over') this.patch(gen, { phase: 'over', result: view.result });
    });
    g.on('error', (e) => {
      if (live() && e.ref === undefined) this.send({ t: 'notice', kind: 'hostError', text: `The host: ${e.message}` });
    });
    g.on('chat', (text) => {
      if (live()) this.chatIn(text);
    });
    // the host's manual adjustments, for this guest to answer with `manual` (in words, as the guest may know the game, CR 400.2).
    g.on('manualProposal', (p) => {
      if (!live()) return;
      this.proposal = { id: p.id, sourceName: p.sourceName, text: p.text, lines: [...p.lines], player: p.player, waiting: [...p.waiting] };
      this.sendProposal(this.proposal);
    });
    g.on('manualClosed', (c) => {
      if (!live()) return;
      if (this.proposal?.id === c.proposal) this.proposal = null;
      this.send({ t: 'manualClosed', proposal: c.proposal, outcome: c.outcome, ...(c.by !== undefined ? { by: c.by } : {}), ...(c.reason !== undefined ? { reason: c.reason } : {}) });
    });
    g.on('disconnected', (reason) => {
      if (!live()) return;
      this.patch(gen, { phase: 'reconnecting', opponentConnected: false });
      this.send({ t: 'notice', kind: 'opponentDropped', text: `The link to the host dropped (${reason}); reconnecting...` });
    });
    g.on('reconnected', () => {
      if (!live()) return;
      this.patch(gen, { phase: g.view?.result ? 'over' : 'playing', opponentConnected: true });
      this.send({ t: 'notice', kind: 'opponentBack', text: 'Reconnected to the host.' });
    });
    g.on('closed', (reason) => {
      if (!live()) return;
      this.game = null;
      this.closeRecording();
      this.patch(gen, { phase: 'closed', opponentConnected: false, closedReason: reason });
      // CL4: a host that left a running game conceded first (CR 104.3a); its view with the result came before the bye.
      const host = g.view?.players.find((p) => p.id === g.opponent.id);
      const text = host?.conceded ? `${g.opponent.name || 'The host'} left the game and conceded (CR 104.3a).`
        : g.view?.result ? leftFinishedGame(g.opponent.name || 'The host')
        : `The game is closed: ${plainClosedReason(reason)}.`;
      this.send({ t: 'notice', kind: 'opponentLeft', text });
    });
  }

  // ---- sending

  private view(gen: number, view: GameView, events: GameEvent[], legal: LegalAction[], seq: number): void {
    if (gen !== this.generation) return;
    this.recording?.shown(seq, view, events);
    this.lastView = { t: 'view', seq, view, events, legal };
    this.send(this.lastView);
  }

  /** Another player's or spectator's chat line: to the browser, and into the table's chat history (M12F). */
  private chatIn(text: string, from?: PlayerId, senderName?: string): void {
    this.remember({ text, ...(from !== undefined ? { from } : {}), ...(senderName !== undefined ? { senderName } : {}) });
    this.send({ t: 'chat', text, ...(from !== undefined ? { from } : {}), ...(senderName !== undefined ? { senderName } : {}) });
  }

  private remember(line: OnlineChatLine): void {
    this.chatLog.push(line);
    if (this.chatLog.length > CHAT_HISTORY_LINES) this.chatLog.splice(0, this.chatLog.length - CHAT_HISTORY_LINES);
  }

  private sendProposal(p: OnlineManualProposal): void {
    this.send({ t: 'manualProposal', proposal: { ...p, lines: [...p.lines], ...(p.waiting ? { waiting: [...p.waiting] } : {}) } });
  }

  private closeProposal(): void {
    const p = this.proposal;
    this.proposal = null;
    if (p) this.send({ t: 'manualClosed', proposal: p.id });
  }

  /**
   * The status, the last view (without its events: they were shown already), a waiting proposal and (M12F) the table's chat so far, for a new socket or a
   * `status` request.
   */
  private resend(): void {
    this.send({ t: 'status', status: this.status });
    if (this.lastView) this.send({ ...this.lastView, events: [] });
    if (this.proposal) this.sendProposal(this.proposal);
    this.send({ t: 'chatHistory', lines: this.chatLog.map((l) => ({ ...l })) });
    // RPL-3: the game the host shared, for a page that was not there when it came (a reload).
    if (this.replayData !== null) this.send({ t: 'replayGame', data: this.replayData });
  }

  /** RPL-3: a guest's game was closed: its recording goes to the library. */
  private closeRecording(): void {
    const r = this.recording;
    this.recording = null;
    void r?.close().catch(() => undefined);
  }

  /** A new game (or none): later events of the old one are ignored. Returns the new generation. */
  private reset(status: OnlineStatus): number {
    this.stopComputers();
    this.closeRecording();
    this.hostLibrary = false;
    this.generation++;
    this.game = null;
    this.lastView = null;
    this.proposal = null;
    this.chatLog = [];
    this.replayData = null;
    this.setStatus(this.generation, status);
    return this.generation;
  }

  private setStatus(gen: number, status: OnlineStatus): void {
    if (gen !== this.generation) return;
    this.status = status;
    // RPL-3: the choice the host has is the recording's.
    if (this.recording && status.replay && !status.replay.shared) this.recording.setAgree(status.replay.agree);
    this.send({ t: 'status', status });
  }

  private patch(gen: number, change: Partial<OnlineStatus>): void {
    if (gen === this.generation) this.setStatus(gen, { ...this.status, ...change });
  }

  private ok(id: number): void {
    this.answer({ t: 'reply', id, ok: true });
  }

  private reply(id: number, error: OnlineError): void {
    this.answer({ t: 'reply', id, ok: false, error });
  }

  /** A reply goes to the socket that sent the command: request ids are a socket's own, so a socket that replaced it never gets it. */
  private answer(m: ServerMessage): void {
    const from = this.asker.getStore();
    if (from !== undefined && from !== this.client) return;
    this.send(m);
  }

  private send(m: ServerMessage): void {
    const c = this.client;
    if (!c) return;
    try {
      c.send(m);
    } catch {
      // a socket that is closing: the next one gets the status
    }
  }
}

/**
 * A proposal for the browser: words only. `p.ops` name the proposer's hidden cards by their real ids, which another screen must not get (CR 400.2).
 * M12-5a: who proposes it and who is still to answer (3-4 players: the two-player host's own proposal too).
 */
function onlineProposal(p: ManualProposal): OnlineManualProposal {
  return {
    id: p.id, sourceName: p.sourceName, text: p.text, lines: [...p.lines],
    ...(p.waiting ? { player: p.player, waiting: [...p.waiting] } : {}),
  };
}

/** M12-5a: net's notices about a player as the browser's notice kinds (a forfeit is a player leaving). */
const NOTICE_KIND: Record<'joined' | 'left' | 'dropped' | 'back' | 'forfeited', Extract<ServerMessage, { t: 'notice' }>['kind']> = {
  joined: 'opponentJoined', left: 'opponentLeft', dropped: 'opponentDropped', back: 'opponentBack', forfeited: 'opponentLeft',
};

/** How long a leaving guest waits for the host to apply its concession before it says bye anyway (ms). */
export const LEAVE_CONCEDE_MS = 3000;

/** RPL-3: a replay status without a choice waiting to be sent (`pending`). */
function settled(r: OnlineReplayStatus): OnlineReplayStatus {
  const { pending: _pending, ...rest } = r;
  return rest;
}

/** Whether `player` is still in a running game in `view` (CR 104.3a: only a player still in the game can concede). */
/** What the player who stayed reads when the other player leaves a game that is already over: no rematch exists online, so it says how to play again. */
export function leftFinishedGame(name: string): string {
  return `${name} left after the game ended. To play again, one of you hosts a new game and the other joins it with the new code.`;
}

function stillPlaying(view: GameView | null, player: string): boolean {
  if (!view || view.result) return false;
  const me = view.players.find((p) => p.id === player);
  return me !== undefined && !me.hasLost && !me.conceded;
}

/** The host player leaves a running game: it concedes first (CR 104.3a), and the guest gets the view with the result before the bye. */
function concedeAsHost(h: GameHost): boolean {
  if (!h.started || !stillPlaying(h.view(), h.player)) return false;
  return h.act({ type: 'concede', player: h.player }).ok;
}

/**
 * The guest player leaves a running game: it concedes first (CR 104.3a) when the link is up, and waits (at most LEAVE_CONCEDE_MS) for the host's view
 * that applies it. A guest whose link is down cannot tell the host; it leaves without conceding (the host can end the game with Forfeit).
 */
async function concedeAsGuest(g: GameGuest): Promise<boolean> {
  if (!g.connected || !stillPlaying(g.view, g.player)) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<{ ok: false }>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false }), LEAVE_CONCEDE_MS);
    timer.unref?.();
  });
  try {
    const r = await Promise.race([g.act({ type: 'concede', player: g.player }), timeout]);
    return r.ok;
  } finally {
    clearTimeout(timer);
  }
}

/** A failed host or join as a reply: net's errors keep their code and details. */
function failure(e: unknown, port: number): OnlineError {
  if (e instanceof NetError) return errorOf(e.code, e.message, e.details.length ? { details: [...e.details] } : {});
  const code = (e as NodeJS.ErrnoException | null)?.code;
  if (code === 'EADDRINUSE') return errorOf('portInUse', `UDP port ${port} is in use (another game or program); pick another port.`);
  if (code === 'EACCES') return errorOf('portInUse', `UDP port ${port} cannot be opened here (permission denied); pick another port.`);
  return errorOf('engineError', e instanceof Error ? e.message : String(e));
}

