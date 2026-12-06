/**
 * Join an online multiplayer lobby by IP address (and optional port) — no join code or pre-selected deck needed.
 * Automatically saves every IP:Port successfully joined so you can rename servers and rejoin with one click.
 */
import { DEFAULT_GAME_PORT, type OnlineError } from '@openmtg/server/online';
import { useEffect, useState } from 'react';
import { ScreenHeader } from '../app/ScreenHeader';
import { useNav } from '../app/nav';
import type { GameDeck } from '../game/services';
import { MAX_NAME_LENGTH, settingsStore, type SettingsStore } from '../settings/settings';
import { useSettings } from '../settings/useSettings';
import { closedReasonText, explainOnlineError } from './errors';
import { LobbyPanel } from './LobbyPanel';
import { loadSavedServers, normalizeServerAddress, recordJoinedServer, removeSavedServer, renameSavedServer, type SavedServer } from './savedServers';
import { ConnectProblem, ErrorBox, OpenGamePanel, defaultOnlineServices, gameOpen, useSetupLink, type OnlineServices } from './setup';

/** The port of an address as typed ("ip:port", "[v6]:port", "name:port", or no port: the default), for the error hints; null when it cannot be read. */
export function addressPort(address: string): number | null {
  const a = address.trim();
  const m = /^\[[^\]]*\](?::(\d+))?$/.exec(a) ?? /^[^:\s]*(?::(\d+))?$/.exec(a);
  if (!m) return null;
  return m[1] === undefined ? DEFAULT_GAME_PORT : Number(m[1]);
}

/** Why the address cannot be used yet, or null (the server checks it again). */
export function addressProblem(address: string): string | null {
  const a = address.trim();
  if (a === '') return 'Enter the host\'s IP address.';
  const port = addressPort(a);
  if (port === null) return 'Write the address as ip:port, for example 203.0.113.7:47620 ([2001:db8::7]:47620 for IPv6).';
  if (!Number.isInteger(port) || port < 1 || port > 65535) return 'The port must be a whole number from 1 to 65535.';
  return null;
}

/** Kept exported for compatibility with existing helper tests. */
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function canonicalJoinCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return s.length === 16 && [...s].every((ch) => CODE_ALPHABET.includes(ch)) ? s : null;
}
export interface Invite {
  address: string | null;
  code: string | null;
}
const ADDRESS_LIKE = /[.:[\]]/;
export function readInvite(text: string): Invite {
  const words = text.split(/[\s,;]+/).filter((w) => w !== '');
  const used = new Set<number>();
  let code: string | null = null;
  const strictGroup = /^[0-9A-HJKMNP-TV-Z]{4}$/i;
  for (const strict of [true, false]) {
    for (let n = 1; n <= 4 && code === null; n++) {
      for (let i = 0; i + n <= words.length && code === null; i++) {
        const run = words.slice(i, i + n);
        if (run.some((w) => ADDRESS_LIKE.test(w)) || (strict && n > 1 && !run.every((w) => strictGroup.test(w)))) continue;
        code = canonicalJoinCode(run.join(''));
        if (code !== null) for (let k = i; k < i + n; k++) used.add(k);
      }
    }
  }
  const rest = words.filter((w, i) => !used.has(i) && !w.endsWith(':'));
  const candidates = rest.filter((w) => ADDRESS_LIKE.test(w));
  let address = candidates.find((w) => addressProblem(w) === null) ?? candidates[0] ?? null;
  const port = rest.find((w) => /^\d{1,5}$/.test(w));
  if (address !== null && port !== undefined && !/(^[^:]*|\]):\d+$/.test(address)) address = `${address}:${port}`;
  return { address, code: code === null ? null : (code.match(/.{4}/g) ?? []).join('-') };
}
export function inviteProblem(text: string, invite: Invite = readInvite(text)): string | null {
  if (text.trim() === '') return 'Enter the host\'s address and the join code.';
  if (invite.address === null) return 'Add the host\'s address to the box: their IP address and port, like 203.0.113.7:47620.';
  const bad = addressProblem(invite.address);
  if (bad) return bad;
  if (invite.code === null) return 'Add the join code the host gave you (16 letters and digits, like XXXX-XXXX-XXXX-XXXX).';
  return null;
}

export function JoinScreen({ services = defaultOnlineServices, settings = settingsStore() }: { services?: OnlineServices; settings?: SettingsStore }) {
  const s = useSettings(settings);
  const nav = useNav();
  const { link, status, view, connected, connectError, connect, enterGame, startedHere } = useSetupLink(services);
  const [decks, setDecks] = useState<GameDeck[] | null>(null);
  const [name, setName] = useState(s.playerNames[0]);
  const [address, setAddress] = useState('');
  const [savedServers, setSavedServers] = useState<SavedServer[]>(() => loadSavedServers());
  const [renamingAddr, setRenamingAddr] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<{ e: OnlineError; port?: number } | null>(null);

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
    : addressProblem(address) ?? (!connected ? 'Connecting to the local FreeMTG server…' : null);

  const joinAddress = async (targetAddress: string) => {
    const cleanAddr = targetAddress.trim();
    if (!cleanAddr || name.trim() === '' || !connected || busy) return;
    if (addressProblem(cleanAddr) !== null) return;
    setAddress(cleanAddr);
    setBusy(true);
    setError(null);
    startedHere.current = true;
    const r = await link.joinLobby({ address: cleanAddr, name: name.trim() });
    setBusy(false);
    if (!r.ok) {
      startedHere.current = false;
      const port = addressPort(cleanAddr);
      setError({ e: r.error, ...(port !== null ? { port } : {}) });
    } else {
      const hostMember = link.status().lobby?.members.find((m) => m.isHost);
      const label = hostMember ? `${hostMember.name}'s Lobby` : undefined;
      setSavedServers(recordJoinedServer(normalizeServerAddress(cleanAddr), label));
    }
  };

  const leave = async () => {
    setLeaving(true);
    const r = await link.leave();
    setLeaving(false);
    startedHere.current = false;
    if (!r.ok) setError({ e: r.error });
  };

  const startRename = (srv: SavedServer) => {
    setRenamingAddr(srv.address);
    setRenameText(srv.name);
  };

  const commitRename = (addr: string) => {
    setSavedServers(renameSavedServer(addr, renameText));
    setRenamingAddr(null);
    setRenameText('');
  };

  const removeServer = (addr: string) => {
    setSavedServers(removeSavedServer(addr));
    if (renamingAddr === addr) setRenamingAddr(null);
  };

  const inLobby = connected && status.role === 'guest' && !!status.lobby && status.phase === 'waiting';
  if (inLobby) startedHere.current = true;
  const joining = !inLobby && (busy || (startedHere.current && status.role === 'guest' && status.phase === 'joining'));
  const otherGame = connected && gameOpen(status) && !inLobby && !joining;
  const closed = connected && startedHere.current && status.role === 'guest' && status.phase === 'closed' && !busy;

  return (
    <div className="screen online-screen">
      <ScreenHeader title="Join an online lobby" />
      {connectError && <ConnectProblem message={connectError.message} onRetry={connect} />}
      {otherGame && (
        <OpenGamePanel
          status={status}
          canReturn={view !== null}
          onReturn={enterGame}
          onLeave={() => void leave()}
          leaving={leaving}
          onShowCode={() => nav.go({ screen: status.role === 'host' ? 'hostOnline' : 'joinOnline' })}
        />
      )}
      {error && <ErrorBox error={explainOnlineError(error.e, error.port !== undefined ? { port: error.port } : {})} />}
      {closed && (
        <p role="alert" className="online-error">
          The lobby was closed: {closedReasonText(status.closedReason, 'the link to the host ended')}.
        </p>
      )}

      {inLobby ? (
        <LobbyPanel link={link} status={status} decks={decks} onLeave={() => void leave()} leaving={leaving} />
      ) : (
        !otherGame && (
          <>
            <section className="hud-panel online-panel" aria-label="Join by IP address">
              <h2>Connect by IP address</h2>
              <p className="online-note">
                Enter the host&apos;s IP address (and port if not {DEFAULT_GAME_PORT}) — no join code needed. You will pick your deck or spectate inside the lobby.
              </p>
              <div className="online-form">
                <label>
                  Your name
                  <input type="text" value={name} maxLength={MAX_NAME_LENGTH} disabled={joining} onChange={(e) => setName(e.target.value)} />
                </label>
                <label>
                  Server IP address
                  <input
                    type="text"
                    value={address}
                    placeholder={`192.168.1.23:${DEFAULT_GAME_PORT}`}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={joining}
                    onChange={(e) => setAddress(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !blocked) void joinAddress(address);
                    }}
                  />
                </label>
              </div>
              <div className="online-buttons">
                {joining ? (
                  <>
                    <span role="status" className="online-status">
                      Connecting to {address.trim()}…
                    </span>
                    <button type="button" onClick={() => void leave()} disabled={leaving}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    {blocked && (
                      <span id="online-join-reason" className="online-note">
                        {blocked}
                      </span>
                    )}
                    <button
                      type="button"
                      className="button-primary"
                      disabled={blocked !== null}
                      {...(blocked ? { 'aria-describedby': 'online-join-reason' } : {})}
                      onClick={() => void joinAddress(address)}
                    >
                      Join lobby
                    </button>
                  </>
                )}
              </div>
            </section>

            <section className="hud-panel online-panel" aria-label="Saved servers">
              <h2>Saved servers</h2>
              {savedServers.length === 0 ? (
                <p className="online-note">
                  Servers you successfully join are automatically saved here with their IP address and port, so you can rename them and rejoin with one click.
                </p>
              ) : (
                <ul className="saved-servers-list">
                  {savedServers.map((srv) => {
                    const isRenaming = renamingAddr === srv.address;
                    return (
                      <li key={srv.address} className="saved-server-row">
                        <div className="saved-server-info">
                          {isRenaming ? (
                            <form
                              className="saved-server-rename-form"
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitRename(srv.address);
                              }}
                            >
                              <input
                                type="text"
                                aria-label={`Rename ${srv.address}`}
                                value={renameText}
                                maxLength={60}
                                autoFocus
                                onChange={(e) => setRenameText(e.target.value)}
                              />
                              <button type="submit" className="lobby-small-btn">
                                Save
                              </button>
                              <button type="button" className="lobby-small-btn" onClick={() => setRenamingAddr(null)}>
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <>
                              <strong className="saved-server-name">{srv.name}</strong>
                              <code className="saved-server-addr">{srv.address}</code>
                            </>
                          )}
                        </div>
                        {!isRenaming && (
                          <div className="saved-server-actions">
                            <button
                              type="button"
                              className="button-primary lobby-small-btn"
                              disabled={joining || !connected || name.trim() === ''}
                              onClick={() => void joinAddress(srv.address)}
                            >
                              Join
                            </button>
                            <button type="button" className="lobby-small-btn" disabled={joining} onClick={() => startRename(srv)}>
                              Rename
                            </button>
                            <button type="button" className="lobby-small-btn" disabled={joining} onClick={() => removeServer(srv.address)}>
                              Remove
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}
