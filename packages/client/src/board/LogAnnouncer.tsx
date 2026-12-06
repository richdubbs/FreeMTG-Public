/**
 * Reads the new lines of the game log to a screen reader as they come (a polite live region, drawn for screen readers only). The log itself is a closed
 * drawer by default, so without this a player who cannot see the board hears the next question but not what happened before it: the other players' spells,
 * attacks and blocks, the damage and the life lost. Lines the screen already speaks elsewhere (the turn and step, in the game bar) and the bookkeeping of
 * every action (passes, mana taps and payments) are left out, damage to a player is said once by its life line, and one change says at most
 * `MAX_SPOKEN` lines. The view's log is already the viewer's own (`viewFor` replaces hidden text, CR 400.2), and a change of viewer (hot-seat) starts
 * afresh, so nothing one player may not know is read out.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { GameView, LogEntry } from '@openmtg/engine';
import { splitSymbols } from '../cards/mana';

/** Lines read out for one change of the view at most; the rest is counted. */
export const MAX_SPOKEN = 5;

/** Lines that only keep the books, or that the game bar already says. */
const QUIET: readonly RegExp[] = [
  /^Turn \d+: .+\.$/,
  /^The .+ step\.$/,
  / passes\.$/,
  / taps .+ for \{/,
  / pays \{[^}]*\}.* with /,
  / pays \{[^}]*\}.* by tapping /,
  / and .+ pass\.$/,
  /^Damage is removed from /,
];

/** A line read aloud: mana symbols by their spoken names ("{G}" -> "one green mana"). */
function spokenText(text: string): string {
  return splitSymbols(text)
    .map((p) => (p.kind === 'text' ? p.text : p.glyph.name))
    .join('');
}

/** The new log lines worth saying, oldest first, as they are read. */
export function spokenLogLines(view: GameView, entries: readonly LogEntry[]): string[] {
  const players = view.players.map((p) => p.name);
  const damageToPlayer = (t: string) => players.some((n) => new RegExp(` deals \\d+ (?:combat )?damage to ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.$`).test(t));
  return entries.filter((e) => !QUIET.some((q) => q.test(e.text)) && !damageToPlayer(e.text)).map((e) => spokenText(e.text));
}

/** The words of one announcement: up to `MAX_SPOKEN` lines, then how many more the log holds. */
export function announcementOf(lines: readonly string[]): string {
  if (lines.length <= MAX_SPOKEN) return lines.join(' ');
  const more = lines.length - MAX_SPOKEN;
  return `${lines.slice(0, MAX_SPOKEN).join(' ')} And ${more} more line${more === 1 ? '' : 's'} in the log.`;
}

export function LogAnnouncer({ view }: { view: GameView }) {
  // the count makes a new element of each announcement, so a line said twice in a row (a land each turn) is read again
  const [said, setSaid] = useState({ text: '', n: 0 });
  const seen = useRef<{ viewer: GameView['viewer']; seq: number } | null>(null);
  useLayoutEffect(() => {
    const last = view.log.length > 0 ? view.log[view.log.length - 1]!.seq : -1;
    const before = seen.current;
    seen.current = { viewer: view.viewer, seq: last };
    // the first view, or another player's view (hot-seat): start from here, say nothing of the past
    if (before === null || before.viewer !== view.viewer) return;
    const fresh = view.log.filter((e) => e.seq > before.seq);
    if (fresh.length === 0) return;
    const lines = spokenLogLines(view, fresh);
    if (lines.length > 0) setSaid((s) => ({ text: announcementOf(lines), n: s.n + 1 }));
  }, [view]);
  return (
    <div className="sr-only log-announcer" aria-live="polite" aria-atomic="true">
      {said.text !== '' && <p key={said.n}>{said.text}</p>}
    </div>
  );
}
