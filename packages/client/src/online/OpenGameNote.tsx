/**
 * The Play screen's line for an online game the local server still has open (the tab was closed or reloaded, the page went elsewhere): who it is with,
 * how far it is, and a button to the Host or Join screen, which offers "Return to the game". It asks the server's token request
 * (`GET /api/online/session`, its `open` field), never the socket: opening a socket here would take the game from another tab that shows it.
 */
import { ONLINE_SESSION_PATH, type OnlineOpenGame, type OnlineSessionResponse } from '@openmtg/server/online';
import { useEffect, useState } from 'react';
import { useNav } from '../app/nav';

/** The open game the local server reports, or null (none, no server, an older server, an error). */
export async function fetchOpenGame(base = ''): Promise<OnlineOpenGame | null> {
  try {
    const res = await fetch(`${base}${ONLINE_SESSION_PATH}`, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<OnlineSessionResponse> | null;
    const open = body?.open;
    return open && (open.role === 'host' || open.role === 'guest') && typeof open.phase === 'string' ? { ...open, others: Array.isArray(open.others) ? open.others : [] } : null;
  } catch {
    return null;
  }
}

function names(list: readonly string[]): string {
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/** The words for an open game. Pure. */
export function openGameText(g: OnlineOpenGame): string {
  const with_ = g.others.length > 0 ? ` with ${names(g.others)}` : '';
  switch (g.phase) {
    case 'starting':
    case 'waiting':
      return g.role === 'host' ? 'You are still hosting an online game; it waits for the other players to join.' : `You are still in the lobby of an online game${with_}.`;
    case 'joining':
      return 'You are still joining an online game.';
    case 'over':
      return `Your online game${with_} has ended; its result is still open.`;
    case 'spectating':
      return `You left your online game${with_}; your FreeMTG still runs it for the others.`;
    case 'reconnecting':
      return `Your online game${with_} is still going (reconnecting to the host).`;
    default:
      return `Your online game${with_} is still going.`;
  }
}

export function OpenGameNote({ load = fetchOpenGame, className = 'new-game-open-online' }: { load?: () => Promise<OnlineOpenGame | null>; className?: string }) {
  const nav = useNav();
  const [open, setOpen] = useState<OnlineOpenGame | null>(null);
  useEffect(() => {
    let live = true;
    load().then((g) => live && setOpen(g), () => live && setOpen(null));
    return () => {
      live = false;
    };
  }, [load]);
  if (!open) return null;
  return (
    <p className={className} role="status">
      {openGameText(open)}{' '}
      <button type="button" className="button-primary" onClick={() => nav.go({ screen: open.role === 'host' ? 'hostOnline' : 'joinOnline' })}>
        Back to that game
      </button>
    </p>
  );
}
