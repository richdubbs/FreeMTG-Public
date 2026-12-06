/**
 * Flexible open-lobby host over UDP (IP:Port only — no join code required).
 * - Opens a lobby immediately without forcing format, player count, or decks up front.
 * - Unlimited guests can join by IP:Port (up to 1,024 simultaneous connections); up to `maxPlayers` (2–4) sit in playing seats,
 *   and everyone else spectates live (receiving public-only views, CR 400.2).
 * - Inside the lobby, the host configures format & maxPlayers, and everyone chooses their own deck and Play/Spectate role.
 * - When ready, the host clicks Start Game; seated players get private views and spectators get live public views (even mid-game joiners!).
 * - After a game ends (or on Return to Lobby), everyone returns to the lobby without disconnecting.
 */
import { randomBytes } from 'node:crypto';
import {
  legalActions, mayActAs, viewFor,
  type AbilityCompiler, type Action, type ActionError, type GameConfig, type GameEvent, type GameResult, type GameState,
  type GameView, type LegalAction, type PlayerId, type StopSettings,
} from '@openmtg/engine';
import { NetError } from '../errors';
import type { LinkOptions } from '../link/channel';
import type { Connection } from '../link/connection';
import { DEFAULT_PORT, HostEndpoint, type HostLimits } from '../link/endpoint';
import type { FaultInjector } from '../link/faults';
import {
  actionErrorMessage, errorMessage, msg, parseGuestMessage,
  type ActionMessage, type DeckSubmission, type LobbyMember, type LobbyRole, type LobbyStateMessage, type LobbyWelcomeMessage,
  type ViewMessage,
} from '../protocol/messages';
import { cleanText } from '../protocol/text';
import { compareVersions, localVersions } from '../protocol/versions';
import { OPEN_LOBBY_CODE } from '../wire/codes';
import { checkProof } from '../wire/crypto';
import { CASUAL, commanderVariantOf, formatName, prepareDeck, type CardSource, type DeckValidator, type PreparedDeck } from './deck';
import { Emitter } from './emitter';
import { tableConfigFor, type ActResult, type HostTransport, type TablePlayer } from './host';
import { eventsFor } from './redact';
import { newSessionToken, OnlineSession, sameSessionToken } from './session';

export interface LobbyHostOptions {
  name: string;
  cards: CardSource;
  format?: string;
  maxPlayers?: 2 | 3 | 4;
  validate?: DeckValidator;
  compiler?: AbilityCompiler;
  port?: number;
  address?: string;
  seed?: string;
  gameOptions?: GameConfig['options'];
  stops?: { host?: Partial<StopSettings>; guest?: Partial<StopSettings>; computer?: Partial<StopSettings> };
  rulesPack?: string | null;
  requireSameRulesPack?: boolean;
  link?: Partial<LinkOptions>;
  faults?: FaultInjector;
  helloTimeout?: number;
  limits?: Partial<HostLimits>;
  transport?: HostTransport;
}

interface InternalMember {
  id: string;
  name: string;
  isHost: boolean;
  /** A computer player the host added: it has no connection, and the host's server plays its seat (`actAs`). */
  computer?: true;
  role: LobbyRole;
  seat?: number;
  playerId?: PlayerId;
  rawDeck: DeckSubmission | null;
  deckName?: string;
  prepared: PreparedDeck | null;
  deckError?: string;
  sessionToken: string;
  conn: Connection | null;
  connected: boolean;
  lastAction: number;
  /** Last state sent to this member for event redaction. */
  lastState: GameState | null;
}

type LobbyHostEvents = {
  lobby: [state: LobbyStateMessage];
  view: [view: GameView, events: GameEvent[]];
  chat: [text: string, from: PlayerId | undefined, senderName: string];
  gameOver: [result: GameResult];
  closed: [reason: string];
  /** A game started: the computer players' seats (`computerPlayers`) are set. */
  started: [];
};

const LOBBY_LIMITS: Partial<HostLimits> = {
  maxPending: 64,
  maxConnections: 1024,
  handshakesPerAddress: { rate: 20, burst: 40 },
  handshakesTotal: { rate: 400, burst: 800 },
};

export class LobbyHost extends Emitter<LobbyHostEvents> {
  readonly port: number;
  readonly hostMemberId = 'm1';
  private format: string;
  private maxPlayers: 2 | 3 | 4;
  private phase: 'lobby' | 'playing' | 'over' = 'lobby';
  private readonly members = new Map<string, InternalMember>();
  private readonly byConn = new Map<Connection, InternalMember>();
  private readonly pending = new Map<Connection, NodeJS.Timeout>();
  private nextMemberNum = 2;
  private deckGen = new Map<string, number>();
  private session: OnlineSession | null = null;
  private seq = 0;
  private lastProgressSeq = 0;
  private hostLastState: GameState | null = null;
  private closedFlag = false;
  private readonly transport: HostTransport;

  private constructor(private readonly o: LobbyHostOptions, transport: HostTransport) {
    super();
    this.transport = transport;
    this.port = transport.port;
    this.format = formatName(o.format ?? 'commander');
    this.maxPlayers = o.maxPlayers ?? 4;
    const hostMember: InternalMember = {
      id: this.hostMemberId,
      name: cleanText(o.name).trim() || 'Host',
      isHost: true,
      role: 'player',
      seat: 1,
      rawDeck: null,
      prepared: null,
      sessionToken: newSessionToken(),
      conn: null,
      connected: true,
      lastAction: 0,
      lastState: null,
    };
    this.members.set(hostMember.id, hostMember);
    transport.onConnection((conn) => this.acceptConnection(conn));
  }

  static async start(o: LobbyHostOptions): Promise<LobbyHost> {
    // The engine build is fingerprinted once per process: here, not while the first guest's hello waits on it.
    localVersions();
    const transport: HostTransport =
      o.transport ??
      (await HostEndpoint.listen({
        code: OPEN_LOBBY_CODE,
        port: o.port ?? DEFAULT_PORT,
        ...(o.address ? { address: o.address } : {}),
        ...(o.link ? { link: o.link } : {}),
        ...(o.faults ? { faults: o.faults } : {}),
        limits: { ...LOBBY_LIMITS, ...o.limits },
      }));
    return new LobbyHost(o, transport);
  }

  get isClosed(): boolean {
    return this.closedFlag;
  }

  get currentFormat(): string {
    return this.format;
  }

  get currentMaxPlayers(): 2 | 3 | 4 {
    return this.maxPlayers;
  }

  get currentPhase(): 'lobby' | 'playing' | 'over' {
    return this.phase;
  }

  get hostPlayerId(): PlayerId | null {
    return this.members.get(this.hostMemberId)?.playerId ?? null;
  }

  get isHostSpectating(): boolean {
    return this.phase !== 'lobby' && this.hostPlayerId === null;
  }

  get state(): GameState | null {
    return this.session?.state ?? null;
  }

  get currentSeq(): number {
    return this.seq;
  }

  lobbySnapshot(): LobbyStateMessage {
    const members: LobbyMember[] = [...this.members.values()].map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      ...(m.seat !== undefined ? { seat: m.seat } : {}),
      ...(m.playerId !== undefined ? { playerId: m.playerId } : {}),
      ...(m.isHost ? { isHost: true } : {}),
      ...(m.computer ? { computer: true } : {}),
      ...(m.deckName !== undefined ? { deckName: m.deckName } : {}),
      deckReady: m.prepared !== null,
      ...(m.deckError !== undefined ? { deckError: m.deckError } : {}),
      connected: m.connected,
    }));
    const seats = [...this.members.values()]
      .filter((m) => m.playerId !== undefined && m.seat !== undefined)
      .sort((a, b) => a.seat! - b.seat!)
      .map((m) => ({ id: m.playerId!, memberId: m.id, name: m.name, seat: m.seat! }));
    return msg<LobbyStateMessage>({
      type: 'lobbyState',
      format: this.format,
      maxPlayers: this.maxPlayers,
      phase: this.phase,
      members,
      seats,
    });
  }

  hostView(): GameView | null {
    if (!this.session) return null;
    return viewFor(this.session.state, this.hostPlayerId);
  }

  hostLegal(): LegalAction[] {
    if (!this.session || !this.hostPlayerId) return [];
    return legalActions(this.session.state, this.hostPlayerId);
  }

  /** Host updates lobby game settings (format and/or maxPlayers). Re-validates all decks against the new format. */
  async setConfig(patch: { format?: string; maxPlayers?: 2 | 3 | 4 }): Promise<{ ok: true } | { ok: false; error: string }> {
    if (this.phase !== 'lobby') return { ok: false, error: 'Settings can only be changed while in the lobby.' };
    if (patch.format !== undefined) {
      this.format = formatName(patch.format);
      if (commanderVariantOf(this.format) === 'duel' && this.maxPlayers > 2) this.maxPlayers = 2;
    }
    if (patch.maxPlayers !== undefined) {
      if (commanderVariantOf(this.format) === 'duel' && patch.maxPlayers > 2) {
        return { ok: false, error: 'Duel Commander is a two-player format.' };
      }
      this.maxPlayers = patch.maxPlayers;
    }
    // Move any excess seated players past maxPlayers to spectator.
    const seated = this.seatedMembers();
    while (seated.length > this.maxPlayers) {
      const extra = seated.pop()!;
      extra.role = 'spectator';
      extra.seat = undefined;
    }
    this.assignSeats();
    // Re-validate every member's deck against the new format.
    await Promise.all([...this.members.values()].map((m) => (m.rawDeck ? this.validateMemberDeck(m, m.rawDeck, m.deckName) : Promise.resolve())));
    this.broadcastLobby();
    return { ok: true };
  }

  async setHostDeck(deck: DeckSubmission | null, deckName?: string): Promise<{ ok: true } | { ok: false; error: string }> {
    if (this.phase !== 'lobby') return { ok: false, error: 'Decks can only be changed while in the lobby.' };
    const host = this.members.get(this.hostMemberId)!;
    await this.applyDeck(host, deck, deckName);
    this.broadcastLobby();
    return { ok: true };
  }

  setMemberRole(memberId: string, role: LobbyRole): { ok: true } | { ok: false; error: string } {
    if (this.phase !== 'lobby') return { ok: false, error: 'Roles can only be changed while in the lobby.' };
    const member = this.members.get(memberId);
    if (!member) return { ok: false, error: 'No such member in the lobby.' };
    if (member.role === role) return { ok: true };
    if (member.computer) return { ok: false, error: 'A computer player cannot spectate: remove it instead.' };
    if (role === 'player') {
      const seated = this.seatedMembers();
      if (seated.length >= this.maxPlayers) {
        return { ok: false, error: `All ${this.maxPlayers} player seats are full. Raise max players or ask someone to spectate.` };
      }
    }
    member.role = role;
    if (role === 'spectator') member.seat = undefined;
    this.assignSeats();
    this.broadcastLobby();
    return { ok: true };
  }

  /** Host starts the game with all seated players (2..maxPlayers); everyone else watches as a live spectator. */
  async startGame(): Promise<{ ok: true } | { ok: false; error: string }> {
    if (this.phase !== 'lobby') return { ok: false, error: 'A game is already running.' };
    const seated = this.seatedMembers().filter((m) => m.connected);
    if (seated.length < 2) return { ok: false, error: 'Need at least 2 seated players to start.' };
    if (seated.length > this.maxPlayers) return { ok: false, error: `Too many seated players (max ${this.maxPlayers}).` };
    if (commanderVariantOf(this.format) === 'duel' && seated.length > 2) {
      return { ok: false, error: 'Duel Commander supports 2 players only.' };
    }
    for (const m of seated) {
      if (!m.rawDeck) return { ok: false, error: `${m.name} has not chosen a deck yet.` };
      if (!m.prepared) await this.validateMemberDeck(m, m.rawDeck, m.deckName);
      if (!m.prepared) return { ok: false, error: `${m.name}'s deck is not valid for ${this.format}: ${m.deckError ?? 'invalid deck'}` };
    }

    const seed = this.o.seed ?? randomBytes(16).toString('hex');
    const players: TablePlayer[] = seated.map((m, idx) => {
      const pid = `p${idx + 1}` as PlayerId;
      m.playerId = pid;
      return {
        id: pid,
        name: m.name,
        deck: m.prepared!,
        ...(m.computer && this.o.stops?.computer
          ? { stops: this.o.stops.computer }
          : m.isHost && this.o.stops?.host
            ? { stops: this.o.stops.host }
            : !m.isHost && !m.computer && this.o.stops?.guest
              ? { stops: this.o.stops.guest }
              : {}),
      };
    });
    for (const m of this.members.values()) {
      if (!seated.includes(m)) m.playerId = undefined;
      m.lastState = null;
      m.lastAction = 0;
    }

    const cfg = tableConfigFor({ format: this.format, ...(this.o.gameOptions ? { gameOptions: this.o.gameOptions } : {}) }, { seed, players });
    this.session = new OnlineSession(cfg);
    this.seq = 0;
    this.lastProgressSeq = 0;
    this.phase = 'playing';
    this.hostLastState = null;

    // Align seat numbers with the game's actual seating order (random for 3-4 players, CR 806.3).
    const order = this.session.state.players.map((p) => p.id);
    for (const m of seated) {
      const idx = order.indexOf(m.playerId!);
      if (idx >= 0) m.seat = idx + 1;
    }

    this.broadcastLobby();
    const startMsg = msg({
      type: 'start',
      players: order.map((id, i) => ({ id, name: this.session!.state.players.find((p) => p.id === id)!.name, seat: i + 1 })),
    });
    for (const m of this.members.values()) {
      if (m.conn && !m.conn.closed) m.conn.send(startMsg);
    }
    this.broadcastViews([], null, undefined);
    this.emit('started');
    return { ok: true };
  }

  /** Host adds a computer player to a free seat. It needs a deck (`setComputerDeck`) before the game can start. */
  addComputer(): { ok: true; memberId: string } | { ok: false; error: string } {
    if (this.phase !== 'lobby') return { ok: false, error: 'Computer players can only be added while in the lobby.' };
    if (this.seatedMembers().length >= this.maxPlayers) return { ok: false, error: `All ${this.maxPlayers} player seats are full.` };
    const taken = new Set([...this.members.values()].map((m) => m.name));
    let n = 1;
    while (taken.has(`Computer ${n}`)) n++;
    const id = `m${this.nextMemberNum++}`;
    this.members.set(id, {
      id, name: `Computer ${n}`, isHost: false, computer: true, role: 'player', seat: 999, rawDeck: null, prepared: null,
      sessionToken: newSessionToken(), conn: null, connected: true, lastAction: 0, lastState: null,
    });
    this.assignSeats();
    this.broadcastLobby();
    return { ok: true, memberId: id };
  }

  /** Host picks (or clears) a computer player's deck. */
  async setComputerDeck(memberId: string, deck: DeckSubmission | null, deckName?: string): Promise<{ ok: true } | { ok: false; error: string }> {
    if (this.phase !== 'lobby') return { ok: false, error: 'Decks can only be changed while in the lobby.' };
    const m = this.members.get(memberId);
    if (!m?.computer) return { ok: false, error: 'No such computer player in the lobby.' };
    await this.applyDeck(m, deck, deckName);
    this.broadcastLobby();
    return { ok: true };
  }

  /** Host removes a computer player from the lobby. */
  removeComputer(memberId: string): { ok: true } | { ok: false; error: string } {
    if (this.phase !== 'lobby') return { ok: false, error: 'Computer players can only be removed while in the lobby.' };
    const m = this.members.get(memberId);
    if (!m?.computer) return { ok: false, error: 'No such computer player in the lobby.' };
    this.members.delete(memberId);
    this.deckGen.delete(memberId);
    this.assignSeats();
    this.broadcastLobby();
    return { ok: true };
  }

  /** The players of the running game that the computer plays. */
  get computerPlayers(): PlayerId[] {
    return [...this.members.values()].filter((m) => m.computer && m.playerId !== undefined).map((m) => m.playerId!);
  }

  /** A computer player's game action, for its seat `player` (the host's server runs the computer). */
  actAs(player: PlayerId, action: Action): ActResult {
    if (!this.session || this.phase === 'lobby') return { ok: false, error: { message: 'No game is running.', rules: [] } };
    if (!this.computerPlayers.includes(player)) return { ok: false, error: { message: 'That seat is not a computer player.', rules: [] } };
    if (!('player' in action) || (action.player !== player && !mayActAs(this.session.state, player, action))) {
      return { ok: false, error: { message: 'That action is not for this seat.', rules: [] } };
    }
    const r = this.applySessionAction(action, null, undefined);
    return r.ok ? { ok: true } : { ok: false, error: r.error };
  }

  /** Return everyone from a finished (or aborted) game back to the lobby without disconnecting. */
  returnToLobby(): { ok: true } | { ok: false; error: string } {
    if (this.phase === 'lobby') return { ok: true };
    this.session = null;
    this.phase = 'lobby';
    this.seq = 0;
    this.lastProgressSeq = 0;
    this.hostLastState = null;
    for (const m of this.members.values()) {
      m.playerId = undefined;
      m.lastState = null;
      m.lastAction = 0;
    }
    this.assignSeats();
    this.broadcastLobby();
    return { ok: true };
  }

  /** Host player performs a game action. */
  act(action: Action): ActResult {
    if (!this.session || this.phase === 'lobby') return { ok: false, error: { message: 'No game is running.', rules: [] } };
    const pid = this.hostPlayerId;
    if (!pid) return { ok: false, error: { message: 'You are spectating this game.', rules: [] } };
    if (!('player' in action) || (action.player !== pid && !mayActAs(this.session.state, pid, action))) {
      return { ok: false, error: { message: 'That action is not for your seat.', rules: [] } };
    }
    const r = this.applySessionAction(action, null, undefined);
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true };
  }

  chat(text: string): void {
    const clean = cleanText(text).slice(0, 500);
    if (!clean) return;
    const host = this.members.get(this.hostMemberId)!;
    const m = msg({ type: 'chat', text: clean, ...(host.playerId ? { from: host.playerId } : {}), senderName: host.name });
    for (const member of this.members.values()) {
      if (member.conn && !member.conn.closed) member.conn.send(m);
    }
  }

  async close(reason = 'host closed the lobby'): Promise<void> {
    if (this.closedFlag) return;
    this.closedFlag = true;
    for (const timer of this.pending.values()) clearTimeout(timer);
    this.pending.clear();
    for (const m of this.members.values()) {
      if (m.conn && !m.conn.closed) {
        m.conn.send(msg({ type: 'bye', reason }));
        m.conn.close(reason);
      }
    }
    await this.transport.close();
    this.emit('closed', reason);
  }

  // ---- internals ----

  private seatedMembers(): InternalMember[] {
    return [...this.members.values()]
      .filter((m) => m.role === 'player')
      .sort((a, b) => (a.seat ?? 999) - (b.seat ?? 999));
  }

  private assignSeats(): void {
    const seated = this.seatedMembers();
    seated.forEach((m, i) => {
      m.seat = i + 1;
    });
  }

  private async applyDeck(m: InternalMember, deck: DeckSubmission | null, deckName?: string): Promise<void> {
    m.rawDeck = deck;
    m.deckName = deckName;
    if (!deck) {
      this.deckGen.set(m.id, (this.deckGen.get(m.id) ?? 0) + 1);
      m.prepared = null;
      m.deckError = undefined;
      return;
    }
    await this.validateMemberDeck(m, deck, deckName);
  }

  private async validateMemberDeck(m: InternalMember, deck: DeckSubmission, deckName?: string): Promise<void> {
    const gen = (this.deckGen.get(m.id) ?? 0) + 1;
    this.deckGen.set(m.id, gen);
    m.rawDeck = deck;
    if (deckName !== undefined) m.deckName = deckName;
    try {
      const res = await prepareDeck(deck, {
        cards: this.o.cards,
        format: this.format,
        ...(this.o.validate ? { validate: this.o.validate } : {}),
        ...(this.o.compiler ? { compiler: this.o.compiler } : {}),
      });
      if (this.deckGen.get(m.id) !== gen) return;
      if (!res.ok) {
        m.prepared = null;
        m.deckError = res.errors[0] ?? 'Deck is not legal for this format.';
      } else {
        m.prepared = res.deck;
        m.deckError = undefined;
      }
    } catch (e) {
      if (this.deckGen.get(m.id) !== gen) return;
      m.prepared = null;
      m.deckError = e instanceof Error ? e.message : 'Deck could not be checked.';
    }
  }

  private acceptConnection(conn: Connection): void {
    if (this.closedFlag) {
      conn.close('lobby closed');
      return;
    }
    const timeout = setTimeout(() => {
      this.pending.delete(conn);
      if (!this.byConn.has(conn)) conn.close('hello timeout');
    }, this.o.helloTimeout ?? 8000);
    timeout.unref();
    this.pending.set(conn, timeout);

    conn.onMessage((raw) => {
      try {
        this.handleMessage(conn, raw);
      } catch {
        conn.close('internal error');
      }
    });
    conn.onClose(() => this.handleClose(conn));
  }

  private handleMessage(conn: Connection, raw: unknown): void {
    const parsed = parseGuestMessage(raw);
    if (!parsed.ok) {
      conn.send(errorMessage(parsed.version ? 'version' : 'badMessage', parsed.error, { fatal: true }));
      if (!this.byConn.has(conn)) conn.close(parsed.error);
      return;
    }
    const m = parsed.message;
    const existing = this.byConn.get(conn);

    if (!existing) {
      if (m.type !== 'lobbyHello') {
        conn.send(errorMessage('badMessage', 'Expected lobbyHello first.', { fatal: true }));
        conn.close('expected lobbyHello');
        return;
      }
      const pendingTimer = this.pending.get(conn);
      if (pendingTimer) clearTimeout(pendingTimer);
      this.pending.delete(conn);

      if (!checkProof(conn.keys, conn.connId, m.proof)) {
        conn.send(errorMessage('badCode', 'Handshake verification failed.', { fatal: true }));
        conn.close('bad proof');
        return;
      }
      const ver = compareVersions(localVersions(this.o.rulesPack ?? null), m.versions, this.o.requireSameRulesPack === true);
      if (ver.fatal) {
        conn.send(errorMessage(ver.fatal.code, ver.fatal.message, { fatal: true }));
        conn.close('version mismatch');
        return;
      }

      // Check for resume token
      let member: InternalMember | undefined;
      let resumed = false;
      if (m.resume) {
        member = [...this.members.values()].find((x) => !x.isHost && sameSessionToken(m.resume, x.sessionToken));
        if (member) {
          if (member.conn && member.conn !== conn && !member.conn.closed) {
            this.byConn.delete(member.conn);
            member.conn.close('resumed elsewhere');
          }
          member.conn = conn;
          member.connected = true;
          resumed = true;
        }
      }

      if (!member) {
        const id = `m${this.nextMemberNum++}`;
        const canSit = this.phase === 'lobby' && this.seatedMembers().length < this.maxPlayers;
        member = {
          id,
          name: cleanText(m.name).trim() || `Guest ${this.nextMemberNum - 1}`,
          isHost: false,
          role: canSit ? 'player' : 'spectator',
          rawDeck: null,
          prepared: null,
          sessionToken: newSessionToken(),
          conn,
          connected: true,
          lastAction: 0,
          lastState: null,
        };
        this.members.set(id, member);
        this.assignSeats();
      }

      this.byConn.set(conn, member);
      const host = this.members.get(this.hostMemberId)!;
      conn.send(
        msg<LobbyWelcomeMessage>({
          type: 'lobbyWelcome',
          memberId: member.id,
          hostName: host.name,
          session: member.sessionToken,
          versions: localVersions(this.o.rulesPack ?? null),
          warnings: ver.warnings,
          resumed,
        }),
      );
      this.broadcastLobby();

      // If a game is already running or finished, immediately send the live game view (private if resumed player, public if spectator)!
      if (this.session && this.phase !== 'lobby') {
        this.sendMemberView(member, [], undefined);
      }
      return;
    }

    // Authenticated member messages
    switch (m.type) {
      case 'lobbyDeck': {
        if (this.phase !== 'lobby') {
          conn.send(errorMessage('illegalAction', 'Decks can only be changed while in the lobby.'));
          return;
        }
        void this.applyDeck(existing, m.deck, m.deckName).then(() => {
          if (!this.closedFlag && this.phase === 'lobby') this.broadcastLobby();
        });
        return;
      }
      case 'lobbyRole': {
        const res = this.setMemberRole(existing.id, m.role);
        if (!res.ok) conn.send(errorMessage('gameFull', res.error));
        return;
      }
      case 'chat': {
        const text = cleanText(m.text).slice(0, 500);
        if (!text) return;
        const out = msg({ type: 'chat', text, ...(existing.playerId ? { from: existing.playerId } : {}), senderName: existing.name });
        for (const mb of this.members.values()) {
          if (mb !== existing && mb.conn && !mb.conn.closed) mb.conn.send(out);
        }
        this.emit('chat', text, existing.playerId, existing.name);
        return;
      }
      case 'sync': {
        conn.send(this.lobbySnapshot());
        if (this.session) this.sendMemberView(existing, [], undefined);
        return;
      }
      case 'bye': {
        this.removeMember(existing, true);
        return;
      }
      case 'action': {
        this.handleGuestAction(existing, m);
        return;
      }
      default:
        return;
    }
  }

  private handleGuestAction(member: InternalMember, m: ActionMessage): void {
    const conn = member.conn;
    if (!conn || !this.session || this.phase === 'lobby') {
      conn?.send(errorMessage('notStarted', 'The game has not started yet.', { ref: m.id }));
      return;
    }
    const pid = member.playerId;
    if (!pid) {
      conn.send(errorMessage('illegalAction', 'Spectators cannot take game actions.', { ref: m.id }));
      return;
    }
    if (m.id <= member.lastAction) {
      conn.send(msg({ type: 'ack', seq: this.seq, ref: m.id }));
      return;
    }
    const a = m.action;
    if (!('player' in a) || (a.player !== pid && !mayActAs(this.session.state, pid, a))) {
      conn.send(errorMessage('notYourPlayer', `You play ${pid}; this action is for another player.`, { ref: m.id }));
      return;
    }
    if (a.type !== 'concede' && a.type !== 'setStops' && m.seq < this.lastProgressSeq) {
      conn.send(errorMessage('stale', 'The game has moved on since that choice.', { ref: m.id }));
      this.sendMemberView(member, [], undefined);
      return;
    }
    const r = this.applySessionAction(a, member, m.id);
    if (!r.ok) {
      conn.send(actionErrorMessage(r.error, m.id));
    }
  }

  private applySessionAction(action: Action, actor: InternalMember | null, ref: number | undefined): { ok: true } | { ok: false; error: ActionError } {
    const session = this.session!;
    const r = session.apply(action);
    if (!r.ok) return { ok: false, error: r.error };
    this.seq++;
    if (action.type !== 'setStops') this.lastProgressSeq = this.seq;
    if (actor && ref !== undefined) actor.lastAction = ref;

    const over = session.state.result !== null;
    if (over && this.phase === 'playing') {
      this.phase = 'over';
      this.broadcastLobby();
    }
    this.broadcastViews(r.events, actor, ref);
    if (over) this.emit('gameOver', session.state.result!);
    return { ok: true };
  }

  private broadcastViews(events: readonly GameEvent[], actor: InternalMember | null, ref: number | undefined): void {
    if (!this.session) return;
    const after = this.session.state;
    // Host UI
    const hostPid = this.hostPlayerId;
    const hostEvs = eventsFor(after, events, hostPid, this.hostLastState ? { before: this.hostLastState } : {});
    this.hostLastState = after;
    this.emit('view', viewFor(after, hostPid), hostEvs);

    // Every connected guest (seated players get private view; spectators get public viewFor(after, null))
    for (const m of this.members.values()) {
      if (m.isHost || !m.conn || m.conn.closed) continue;
      this.sendMemberView(m, events, actor === m ? ref : undefined);
    }
  }

  private sendMemberView(m: InternalMember, events: readonly GameEvent[], ref: number | undefined): void {
    if (!this.session || !m.conn || m.conn.closed) return;
    const after = this.session.state;
    const viewer = m.playerId ?? null;
    const evs = eventsFor(after, events, viewer, m.lastState ? { before: m.lastState } : {});
    m.lastState = after;
    const legal = viewer ? legalActions(after, viewer) : [];
    m.conn.send(
      msg<ViewMessage>({
        type: 'view',
        seq: this.seq,
        view: viewFor(after, viewer),
        events: evs,
        legal,
        ...(ref !== undefined ? { ref } : {}),
      }),
    );
  }

  private handleClose(conn: Connection): void {
    const timer = this.pending.get(conn);
    if (timer) clearTimeout(timer);
    this.pending.delete(conn);
    const member = this.byConn.get(conn);
    if (!member) return;
    this.byConn.delete(conn);
    if (member.conn !== conn) return;
    member.conn = null;
    this.removeMember(member, false);
  }

  private removeMember(member: InternalMember, voluntary: boolean): void {
    if (member.isHost) return;
    if (this.phase === 'lobby' || !member.playerId) {
      // In lobby or spectator: cleanly remove so seats & lists stay tidy.
      this.members.delete(member.id);
      this.assignSeats();
      this.broadcastLobby();
      return;
    }
    member.connected = false;
    if (voluntary && this.session && this.phase === 'playing') {
      const p = this.session.state.players.find((x) => x.id === member.playerId);
      if (p && !p.hasLost) {
        this.applySessionAction({ type: 'concede', player: member.playerId }, member, undefined);
      }
    }
    this.broadcastLobby();
  }

  private broadcastLobby(): void {
    const snap = this.lobbySnapshot();
    for (const m of this.members.values()) {
      if (m.conn && !m.conn.closed) m.conn.send(snap);
    }
    this.emit('lobby', snap);
  }
}
