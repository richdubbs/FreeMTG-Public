/**
 * Flexible open multiplayer lobby shared by both HostScreen and JoinScreen.
 * Unlimited members can join by IP:Port (no join code); up to maxPlayers (2-4) sit in playing seats
 * and everyone else watches live as a spectator. Format, max players, roles, and decks are all chosen here.
 */
import type { OnlineLobbyMember, OnlineStatus } from '@openmtg/server/online';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { findFormatId, formatOption } from '../decks/formats';
import { DeckChooser } from '../game/DeckOptions';
import { FORMATS, unplayableReason } from '../game/config';
import type { GameDeck } from '../game/services';
import type { OnlineLink } from './OnlineLink';
import { explainOnlineError } from './errors';
import { PortForwardingHelp, toOnlineDeck } from './setup';

const MAX_CHAT = 500;

export function LobbyPanel(props: {
  link: OnlineLink;
  status: OnlineStatus;
  decks: GameDeck[] | null;
  onLeave: () => void;
  leaving: boolean;
}) {
  const { link, status, decks, onLeave, leaving } = props;
  const lobby = status.lobby!;
  const isHost = status.role === 'host';
  const chat = useSyncExternalStore(link.subscribe, link.chat);
  const [deckId, setDeckId] = useState('');
  /** The deck the host picked for each computer player (by member id). */
  const [computerDecks, setComputerDecks] = useState<Record<string, string>>({});
  const [chatText, setChatText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const chatListRef = useRef<HTMLOListElement>(null);

  const me = useMemo(() => lobby.members.find((m) => m.id === lobby.youId) ?? null, [lobby.members, lobby.youId]);
  const players = useMemo(() => lobby.members.filter((m) => m.role === 'player'), [lobby.members]);
  const spectators = useMemo(() => lobby.members.filter((m) => m.role === 'spectator'), [lobby.members]);
  const selectedDeck = useMemo(() => decks?.find((d) => d.id === deckId) ?? null, [decks, deckId]);
  /** The host keeps the format's display name ("Commander", "Duel Commander"); the format list and checks here use its id. */
  const formatId = findFormatId(lobby.format) ?? lobby.format;
  const localDeckIssue = selectedDeck ? unplayableReason(selectedDeck.deck, formatId) : null;

  const lastChatN = chat[chat.length - 1]?.n;
  useEffect(() => {
    const el = chatListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastChatN]);

  const startBlocked = useMemo(() => {
    const activeSeated = players.filter((p) => p.connected);
    if (activeSeated.length < 2) return 'Need at least 2 seated players to start.';
    if (activeSeated.length > lobby.maxPlayers) return `Too many seated players (max ${lobby.maxPlayers}).`;
    for (const p of activeSeated) {
      if (!p.deckName && !p.deckReady) return `Waiting for ${p.name} to choose a deck.`;
      if (p.deckError) return `${p.name}'s deck has a problem for ${formatOption(formatId).name}.`;
      if (!p.deckReady) return `Checking ${p.name}'s deck…`;
    }
    return null;
  }, [players, lobby.maxPlayers, formatId]);

  const onFormatChange = async (format: string) => {
    setProblem(null);
    const r = await link.setLobbyConfig({ format });
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onMaxPlayersChange = async (maxPlayers: 2 | 3 | 4) => {
    setProblem(null);
    const r = await link.setLobbyConfig({ maxPlayers });
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onDeckChange = async (id: string) => {
    setDeckId(id);
    setProblem(null);
    const found = decks?.find((d) => d.id === id) ?? null;
    const r = found ? await link.setLobbyDeck(toOnlineDeck(found.deck), found.name) : await link.setLobbyDeck(null);
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onAddComputer = async () => {
    setProblem(null);
    const r = await link.addLobbyComputer();
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onRemoveComputer = async (memberId: string) => {
    setProblem(null);
    const r = await link.removeLobbyComputer(memberId);
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onComputerDeckChange = async (memberId: string, id: string) => {
    setComputerDecks((was) => ({ ...was, [memberId]: id }));
    setProblem(null);
    const found = decks?.find((d) => d.id === id) ?? null;
    const r = found ? await link.setLobbyDeck(toOnlineDeck(found.deck), found.name, memberId) : await link.setLobbyDeck(null, undefined, memberId);
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onToggleRole = async (member: OnlineLobbyMember, role: 'player' | 'spectator') => {
    setProblem(null);
    const r = await link.setLobbyRole(role, isHost && member.id !== lobby.youId ? member.id : undefined);
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onStart = async () => {
    if (startBlocked || starting) return;
    setStarting(true);
    setProblem(null);
    const r = await link.startLobbyGame();
    setStarting(false);
    if (!r.ok) setProblem(explainOnlineError(r.error).message);
  };

  const onSendChat = async () => {
    const t = chatText.trim();
    if (!t) return;
    const r = await link.say(t.slice(0, MAX_CHAT));
    if (r.ok) setChatText('');
    else setProblem(explainOnlineError(r.error).message);
  };

  const isDuelCommander = formatId === 'duel';
  const canTakeSeat = players.length < lobby.maxPlayers;
  const shownPort = status.port ?? 47620;

  return (
    <section className="hud-panel online-panel online-waiting lobby-panel" aria-label="Multiplayer lobby">
      <div className="lobby-header">
        <div>
          <h2>{isHost ? 'Your Multiplayer Lobby' : 'Multiplayer Lobby'}</h2>
          <p className="online-note">
            {isHost ? (
              <>
                Friends join with your public IP address and port <code>{shownPort}</code> (UDP) — no join code needed. Anyone beyond the player seats watches live as a spectator.
              </>
            ) : (
              <>
                Connected to <code>{status.address ?? 'host'}</code>. Pick your deck or switch to Spectate while the host sets up the match.
              </>
            )}
          </p>
        </div>
        <div className="lobby-counts" aria-label="Lobby counts">
          <span className="lobby-pill">
            Players: {players.length} / {lobby.maxPlayers}
          </span>
          <span className="lobby-pill">Spectators: {spectators.length}</span>
        </div>
      </div>

      {problem && (
        <p className="online-error" role="alert">
          {problem}
        </p>
      )}

      <div className="lobby-grid">
        <div className="lobby-col">
          <div className="lobby-box">
            <h3>Game settings</h3>
            {isHost ? (
              <div className="online-form">
                <label>
                  Game type / Format
                  <select value={formatId} onChange={(e) => void onFormatChange(e.target.value)}>
                    {FORMATS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Player seats
                  <select value={lobby.maxPlayers} onChange={(e) => void onMaxPlayersChange(Number(e.target.value) as 2 | 3 | 4)}>
                    <option value={2}>2 players</option>
                    {!isDuelCommander && <option value={3}>3 players</option>}
                    {!isDuelCommander && <option value={4}>4 players</option>}
                  </select>
                </label>
              </div>
            ) : (
              <dl className="online-facts">
                <dt>Format</dt>
                <dd>
                  <strong>{formatOption(formatId).name}</strong>
                </dd>
                <dt>Player seats</dt>
                <dd>{lobby.maxPlayers} players (extra guests spectate)</dd>
              </dl>
            )}
          </div>

          <div className="lobby-box">
            <h3>Your seat &amp; deck</h3>
            {me && (
              <div className="lobby-role-bar">
                <span>
                  Role: <strong>{me.role === 'player' ? 'Playing' : 'Spectating'}</strong>
                </span>
                {me.role === 'player' ? (
                  <button type="button" onClick={() => void onToggleRole(me, 'spectator')}>
                    Switch to Spectate
                  </button>
                ) : (
                  <button type="button" disabled={!canTakeSeat} onClick={() => void onToggleRole(me, 'player')}>
                    {canTakeSeat ? 'Take a Player Seat' : 'Seats full'}
                  </button>
                )}
              </div>
            )}
            <DeckChooser
              decks={decks ?? []}
              value={deckId}
              onChange={(id) => void onDeckChange(id)}
              disabled={decks === null}
              placeholder={decks === null ? 'Loading decks…' : 'Choose a deck…'}
            />
            {me?.deckError ? (
              <p className="online-error" role="alert">
                {me.deckError}
              </p>
            ) : localDeckIssue ? (
              <p className="online-error">{localDeckIssue}</p>
            ) : me?.deckReady ? (
              <p className="online-note lobby-ready-note">Deck ready: {me.deckName ?? selectedDeck?.name ?? 'Selected'}</p>
            ) : me?.role === 'spectator' ? (
              <p className="online-note">You are spectating — no deck is needed unless you take a seat.</p>
            ) : (
              <p className="online-note">Pick any deck for {formatOption(formatId).name} to get ready.</p>
            )}
          </div>
        </div>

        <div className="lobby-col">
          <div className="lobby-box">
            <h3>
              Seated players ({players.length} / {lobby.maxPlayers})
            </h3>
            <ul className="lobby-members" aria-label="Seated players">
              {players.map((m) => {
                const isYou = m.id === lobby.youId;
                return (
                  <li key={m.id} className="lobby-member" data-ready={m.deckReady || undefined} data-error={m.deckError ? true : undefined}>
                    <div className="lobby-member-main">
                      <span className="online-dot" data-on={m.connected || undefined} aria-hidden="true" />
                      <strong>{m.name}</strong>
                      {m.isHost && <span className="lobby-tag">Host</span>}
                      {m.computer && <span className="lobby-tag">Computer</span>}
                      {isYou && <span className="lobby-tag">You</span>}
                    </div>
                    <div className="lobby-member-meta">
                      <span className="lobby-deck-state">
                        {m.deckReady ? `Ready · ${m.deckName ?? 'Deck'}` : m.deckError ? `Invalid deck: ${m.deckError}` : 'Choosing deck…'}
                      </span>
                      {isHost && m.computer && (
                        <button type="button" className="lobby-small-btn" onClick={() => void onRemoveComputer(m.id)}>
                          Remove
                        </button>
                      )}
                      {isHost && !isYou && !m.computer && (
                        <button type="button" className="lobby-small-btn" onClick={() => void onToggleRole(m, 'spectator')}>
                          Move to Spectate
                        </button>
                      )}
                    </div>
                    {isHost && m.computer && (
                      <DeckChooser
                        decks={decks ?? []}
                        value={computerDecks[m.id] ?? ''}
                        onChange={(id) => void onComputerDeckChange(m.id, id)}
                        disabled={decks === null}
                        placeholder={decks === null ? 'Loading decks…' : `Choose a deck for ${m.name}…`}
                      />
                    )}
                  </li>
                );
              })}
              {players.length === 0 && <li className="online-note">No one is seated to play yet.</li>}
            </ul>
            {isHost && (
              <button type="button" className="lobby-small-btn" disabled={!canTakeSeat} onClick={() => void onAddComputer()}>
                {canTakeSeat ? 'Add computer player' : 'Seats full'}
              </button>
            )}

            <h3>Spectators ({spectators.length})</h3>
            <ul className="lobby-members" aria-label="Spectators">
              {spectators.map((m) => {
                const isYou = m.id === lobby.youId;
                return (
                  <li key={m.id} className="lobby-member">
                    <div className="lobby-member-main">
                      <span className="online-dot" data-on={m.connected || undefined} aria-hidden="true" />
                      <strong>{m.name}</strong>
                      {m.isHost && <span className="lobby-tag">Host</span>}
                      {isYou && <span className="lobby-tag">You</span>}
                    </div>
                    <div className="lobby-member-meta">
                      <span className="lobby-deck-state">Watching live</span>
                      {isHost && !isYou && canTakeSeat && (
                        <button type="button" className="lobby-small-btn" onClick={() => void onToggleRole(m, 'player')}>
                          Give Seat
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
              {spectators.length === 0 && <li className="online-note">No spectators yet. Anyone else who joins can watch live.</li>}
            </ul>
          </div>

          <div className="lobby-box lobby-chat-box">
            <h3>Lobby chat</h3>
            <ol className="online-chat-lines lobby-chat-lines" aria-label="Lobby chat" ref={chatListRef}>
              {chat.map((c) => (
                <li key={c.n} data-from={c.from}>
                  <b>{c.from === 'me' ? 'You' : c.senderName ?? 'Guest'}:</b> {c.text}
                </li>
              ))}
              {chat.length === 0 && <li className="online-note">Chat with everyone in the lobby while picking decks.</li>}
            </ol>
            <form
              className="online-chat-form"
              onSubmit={(e) => {
                e.preventDefault();
                void onSendChat();
              }}
            >
              <input
                type="text"
                aria-label="Lobby chat message"
                placeholder="Say something to the lobby…"
                value={chatText}
                maxLength={MAX_CHAT}
                onChange={(e) => setChatText(e.target.value)}
              />
              <button type="submit" disabled={chatText.trim() === ''}>
                Send
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="online-buttons lobby-actions">
        <button type="button" onClick={onLeave} disabled={leaving}>
          {leaving ? 'Leaving…' : isHost ? 'Close lobby' : 'Leave lobby'}
        </button>
        {isHost ? (
          <>
            {startBlocked && <span className="online-note">{startBlocked}</span>}
            <button type="button" className="button-primary" disabled={startBlocked !== null || starting} onClick={() => void onStart()}>
              {starting ? 'Starting…' : 'Start game'}
            </button>
          </>
        ) : (
          <span role="status" className="online-status">
            Waiting for the host to start the game…
          </span>
        )}
      </div>

      {isHost && <PortForwardingHelp port={shownPort} players={lobby.maxPlayers} />}
    </section>
  );
}
