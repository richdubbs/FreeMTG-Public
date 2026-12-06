/**
 * Host an online multiplayer lobby: pick your name and UDP port, then open the lobby right away.
 * No join code, no pre-selected deck, and no locked player count before hosting — everyone picks
 * format, player seats, spectator roles, and decks together inside the lobby.
 */
import { DEFAULT_GAME_PORT, type OnlineError } from '@openmtg/server/online';
import { useEffect, useRef, useState } from 'react';
import { ScreenHeader } from '../app/ScreenHeader';
import type { GameDeck } from '../game/services';
import { MAX_NAME_LENGTH, settingsStore, type SettingsStore } from '../settings/settings';
import { useSettings } from '../settings/useSettings';
import { explainOnlineError } from './errors';
import { LobbyPanel } from './LobbyPanel';
import { ConnectProblem, ErrorBox, OpenGamePanel, PortForwardingHelp, defaultOnlineServices, gameOpen, useSetupLink, type OnlineServices } from './setup';

/** A port the player typed: a whole number from 1 to 65535 (0, any free port, is for tests and the server's own use). */
export function portProblem(port: number): string | null {
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? null : 'The port must be a whole number from 1 to 65535.';
}

export function HostScreen({ services = defaultOnlineServices, settings = settingsStore() }: { services?: OnlineServices; settings?: SettingsStore }) {
  const s = useSettings(settings);
  const { link, status, view, connected, connectError, connect, enterGame, startedHere } = useSetupLink(services);
  const [decks, setDecks] = useState<GameDeck[] | null>(null);
  const [name, setName] = useState(s.playerNames[0]);
  const [port, setPort] = useState(DEFAULT_GAME_PORT);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<{ e: OnlineError; port: number; hosting?: boolean } | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    services.listDecks().then(
      (list) => live && setDecks(list),
      () => live && setDecks([]),
    );
    return () => {
      live = false;
    };
  }, [services]);

  const blocked = name.trim() === ''
    ? 'Enter your name.'
    : portProblem(port) ?? (!connected ? 'Connecting to the local FreeMTG server…' : null);

  const openLobby = async () => {
    if (blocked || busy) return;
    setBusy(true);
    setError(null);
    startedHere.current = true;
    const r = await link.hostLobby({ name: name.trim(), port });
    setBusy(false);
    if (!r.ok) {
      startedHere.current = false;
      setError({ e: r.error, port, hosting: true });
    }
  };

  const leave = async () => {
    setLeaving(true);
    const r = await link.leave();
    setLeaving(false);
    startedHere.current = false;
    if (!r.ok) setError({ e: r.error, port });
  };

  const hostingLobby = status.role === 'host' && !!status.lobby && status.phase === 'waiting';
  if (connected && hostingLobby) startedHere.current = true;
  const otherGame = connected && gameOpen(status) && !hostingLobby && !(status.role === 'host' && status.phase === 'starting' && startedHere.current);

  return (
    <div className="screen online-screen" ref={screenRef}>
      <ScreenHeader title="Host an online lobby" />
      {connectError && <ConnectProblem message={connectError.message} onRetry={connect} />}
      {otherGame && <OpenGamePanel status={status} canReturn={view !== null} onReturn={enterGame} onLeave={() => void leave()} leaving={leaving} />}
      {error && <ErrorBox error={explainOnlineError(error.e, { port: error.port, hosting: error.hosting === true })} />}

      {hostingLobby ? (
        <LobbyPanel link={link} status={status} decks={decks} onLeave={() => void leave()} leaving={leaving} />
      ) : (
        !otherGame && (
          <section className="hud-panel online-panel" aria-label="Host a lobby">
            <h2>Open a lobby</h2>
            <p className="online-note">
              Open your lobby first — no join code or pre-picked deck required. Anyone can join using your IP address and port, and you can choose the game type,
              player seats, spectators, and decks together inside the lobby.
            </p>
            <div className="online-form">
              <label>
                Your name
                <input type="text" value={name} maxLength={MAX_NAME_LENGTH} disabled={busy} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                UDP port
                <input
                  type="number"
                  min={1}
                  max={65535}
                  disabled={busy}
                  value={Number.isNaN(port) ? '' : port}
                  onChange={(e) => setPort(e.target.valueAsNumber)}
                />
              </label>
            </div>
            <div className="online-buttons">
              {blocked && (
                <span id="online-host-reason" className="online-note">
                  {blocked}
                </span>
              )}
              <button
                type="button"
                className="button-primary"
                disabled={blocked !== null || busy}
                {...(blocked ? { 'aria-describedby': 'online-host-reason' } : {})}
                onClick={() => void openLobby()}
              >
                {busy ? 'Opening lobby…' : 'Open lobby'}
              </button>
            </div>
            <PortForwardingHelp port={Number.isInteger(port) ? port : DEFAULT_GAME_PORT} players={4} />
          </section>
        )
      )}
    </div>
  );
}
