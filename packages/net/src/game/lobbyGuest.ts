/**
 * Guest side of a flexible open lobby over UDP (connects by IP:Port only — no join code or pre-selected deck required).
 * Receives live lobby state, can pick/change decks and toggle Play/Spectate inside the lobby, and plays or spectates seamlessly.
 */
import type { Action, ActionError, GameEvent, GameView, LegalAction, PlayerId } from '@openmtg/engine';
import { NetError, type NetErrorCode } from '../errors';
import type { Connection } from '../link/connection';
import { connect, type EndpointOptions } from '../link/endpoint';
import {
  msg, parseHostMessage,
  type DeckSubmission, type ErrorMessage, type LobbyHelloMessage, type LobbyRole, type LobbyStateMessage, type LobbyWelcomeMessage,
} from '../protocol/messages';
import { cleanText } from '../protocol/text';
import { localVersions } from '../protocol/versions';
import { OPEN_LOBBY_CODE } from '../wire/codes';
import { helloProof } from '../wire/crypto';
import { Emitter } from './emitter';
import type { GuestActResult } from './guest';

export interface LobbyGuestOptions extends EndpointOptions {
  host: string;
  port: number;
  name: string;
  rulesPack?: string | null;
  welcomeTimeout?: number;
  reconnect?: { attempts?: number; delayMs?: number };
  resume?: string;
  connector?: (o: LobbyGuestOptions) => Promise<Connection>;
}

type LobbyGuestEvents = {
  lobby: [state: LobbyStateMessage];
  view: [view: GameView, events: GameEvent[]];
  error: [error: ErrorMessage];
  chat: [text: string, from: PlayerId | undefined, senderName: string | undefined];
  disconnected: [reason: string];
  reconnected: [];
  closed: [reason: string];
};

const FINAL: ReadonlySet<NetErrorCode> = new Set<NetErrorCode>(['badCode', 'version', 'rulesPack']);

export class LobbyGuest extends Emitter<LobbyGuestEvents> {
  memberId = '';
  hostName = '';
  warnings: string[] = [];
  lobby: LobbyStateMessage | null = null;
  view: GameView | null = null;
  legal: LegalAction[] = [];
  seq = -1;
  private conn: Connection | null = null;
  private token: string | null = null;
  private nextId = 1;
  private readonly waiting = new Map<number, (r: GuestActResult) => void>();
  private welcomeWaiter: { resolve: (w: LobbyWelcomeMessage) => void; reject: (e: NetError) => void } | null = null;
  private leaving = false;
  private ended = false;
  private ready = false;
  private reconnecting = false;

  private constructor(private readonly o: LobbyGuestOptions) {
    super();
  }

  static async join(o: LobbyGuestOptions): Promise<LobbyGuest> {
    const g = new LobbyGuest(o);
    if (o.resume) g.token = o.resume;
    const w = await g.handshake();
    g.memberId = w.memberId;
    g.hostName = w.hostName;
    g.warnings = w.warnings;
    g.token = w.session;
    return g;
  }

  get session(): string | null {
    return this.token;
  }

  get connected(): boolean {
    return this.ready && this.conn !== null && !this.conn.closed;
  }

  get player(): PlayerId | null {
    const me = this.lobby?.members.find((m) => m.id === this.memberId);
    return me?.playerId ?? null;
  }

  get isSpectator(): boolean {
    const me = this.lobby?.members.find((m) => m.id === this.memberId);
    return me ? me.role === 'spectator' : false;
  }

  setDeck(deck: DeckSubmission | null, deckName?: string): void {
    this.conn?.send(msg({ type: 'lobbyDeck', deck, ...(deckName !== undefined ? { deckName: cleanText(deckName).slice(0, 120) } : {}) }));
  }

  setRole(role: LobbyRole): void {
    this.conn?.send(msg({ type: 'lobbyRole', role }));
  }

  act(action: Action): Promise<GuestActResult> {
    const conn = this.conn;
    if (!conn || conn.closed || !this.ready) {
      return Promise.resolve({ ok: false, error: { code: 'disconnected', message: 'Not connected to the host.', rules: [] } });
    }
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      conn.send(msg({ type: 'action', id, seq: Math.max(0, this.seq), action }));
    });
  }

  sync(): void {
    this.conn?.send(msg({ type: 'sync' }));
  }

  chat(text: string): void {
    this.conn?.send(msg({ type: 'chat', text: cleanText(text).slice(0, 500) }));
  }

  async leave(reason = 'left the lobby'): Promise<void> {
    if (this.ended) return;
    this.leaving = true;
    this.ended = true;
    this.failWaiting('disconnected', 'Left the lobby.');
    if (this.conn && !this.conn.closed) {
      this.conn.send(msg({ type: 'bye', reason }));
      this.conn.close(reason);
    }
    this.conn = null;
    this.ready = false;
    this.emit('closed', reason);
  }

  private async handshake(): Promise<LobbyWelcomeMessage> {
    // Read before the link opens: the first call fingerprints the engine's sources, long enough on a slow disk to outlast the link's idle timeout.
    const versions = localVersions(this.o.rulesPack ?? null);
    const conn = this.o.connector
      ? await this.o.connector(this.o)
      : await connect({
          host: this.o.host,
          port: this.o.port,
          code: OPEN_LOBBY_CODE,
          ...(this.o.link ? { link: this.o.link } : {}),
          ...(this.o.faults ? { faults: this.o.faults } : {}),
          ...(this.o.handshakeTimeout !== undefined ? { handshakeTimeout: this.o.handshakeTimeout } : {}),
        });
    this.conn = conn;
    this.ready = false;
    conn.onMessage((raw) => this.handleMessage(raw));
    conn.onClose((reason) => this.handleClose(conn, reason));

    const proof = helloProof(conn.keys, conn.connId);
    const hello: LobbyHelloMessage = msg({
      type: 'lobbyHello',
      versions,
      name: cleanText(this.o.name).trim() || 'Guest',
      proof,
      ...(this.token ? { resume: this.token } : {}),
    });

    const welcome = await new Promise<LobbyWelcomeMessage>((resolve, reject) => {
      const t = setTimeout(() => {
        if (this.welcomeWaiter) {
          this.welcomeWaiter = null;
          conn.close('welcome timeout');
          reject(new NetError('timeout', 'The host did not answer after connecting.'));
        }
      }, this.o.welcomeTimeout ?? 8000);
      t.unref();
      this.welcomeWaiter = {
        resolve: (w) => {
          clearTimeout(t);
          this.welcomeWaiter = null;
          resolve(w);
        },
        reject: (e) => {
          clearTimeout(t);
          this.welcomeWaiter = null;
          reject(e);
        },
      };
      conn.send(hello);
    });
    this.ready = true;
    return welcome;
  }

  private handleMessage(raw: unknown): void {
    const m = parseHostMessage(raw);
    if (!m) return;
    switch (m.type) {
      case 'lobbyWelcome':
        this.welcomeWaiter?.resolve(m);
        return;
      case 'lobbyState':
        this.lobby = m;
        if (m.phase === 'lobby') {
          this.view = null;
          this.legal = [];
          this.seq = -1;
        }
        this.emit('lobby', m);
        return;
      case 'view': {
        if (m.seq < this.seq) return;
        this.seq = m.seq;
        this.view = m.view;
        this.legal = m.legal;
        if (m.ref !== undefined) {
          const w = this.waiting.get(m.ref);
          if (w) {
            this.waiting.delete(m.ref);
            w({ ok: true });
          }
        }
        this.emit('view', m.view, m.events);
        return;
      }
      case 'ack': {
        const w = this.waiting.get(m.ref);
        if (w) {
          this.waiting.delete(m.ref);
          w({ ok: true });
        }
        return;
      }
      case 'error': {
        if (this.welcomeWaiter) {
          this.welcomeWaiter.reject(new NetError(m.code, m.message, m.details));
          return;
        }
        if (m.ref !== undefined) {
          const w = this.waiting.get(m.ref);
          if (w) {
            this.waiting.delete(m.ref);
            w({ ok: false, error: { code: m.code, message: m.message, rules: m.rules ?? [] } });
            return;
          }
        }
        this.emit('error', m);
        return;
      }
      case 'chat':
        this.emit('chat', m.text, m.from, m.senderName);
        return;
      case 'bye':
        this.ended = true;
        this.ready = false;
        this.failWaiting('closed', m.reason);
        this.conn?.close(m.reason);
        this.conn = null;
        this.emit('closed', `host left: ${m.reason}`);
        return;
      default:
        return;
    }
  }

  private handleClose(conn: Connection, reason: string): void {
    if (this.conn !== conn) return;
    this.conn = null;
    this.ready = false;
    if (this.welcomeWaiter) {
      this.welcomeWaiter.reject(new NetError('closed', reason));
      return;
    }
    if (this.leaving || this.ended) return;
    this.failWaiting('disconnected', 'Connection lost.');
    this.emit('disconnected', reason);
    void this.reconnectLoop();
  }

  private async reconnectLoop(): Promise<void> {
    if (this.reconnecting || this.ended) return;
    this.reconnecting = true;
    const attempts = this.o.reconnect?.attempts ?? 15;
    const delayMs = this.o.reconnect?.delayMs ?? 1500;
    try {
      for (let i = 0; i < attempts && !this.ended; i++) {
        await new Promise((r) => setTimeout(r, delayMs));
        if (this.ended) return;
        try {
          await this.handshake();
          this.sync();
          this.emit('reconnected');
          return;
        } catch (e) {
          if (e instanceof NetError && FINAL.has(e.code)) {
            this.ended = true;
            this.emit('closed', e.message);
            return;
          }
        }
      }
      if (!this.ended) {
        this.ended = true;
        this.emit('closed', 'Could not reconnect to the host.');
      }
    } finally {
      this.reconnecting = false;
    }
  }

  private failWaiting(code: NetErrorCode, message: string): void {
    for (const w of this.waiting.values()) {
      w({ ok: false, error: { code, message, rules: [] } });
    }
    this.waiting.clear();
  }
}
