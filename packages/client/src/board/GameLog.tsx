/**
 * The game log with its rule citations (docs/ARCHITECTURE.md "Rules citations everywhere": every log entry carries `rules`). Newest entry first, a filter by turn,
 * and an expand toggle: collapsed, the panel shows the latest entries only. Entries the view replaced with public text (`privateText`, CR 400.2) arrive already
 * redacted from `viewFor`.
 *
 * Hidden behind the Log button of the side rail: open, it is a drawer over the table's right edge, so
 * opening or closing it moves nothing in the rail.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameView, LogEntry, ObjectId, PlayerId } from '@openmtg/engine';
import { SymbolText } from '../cards';
import { APP } from '../engine-build';
import { stripRuleCitations } from '../cards/stripRules';
import { useBoard } from './context';
import { playerName } from '../game/labels';
import { isHidden, logTurns, objectName } from './model';

/** Entries shown while the log is collapsed. */
export const COLLAPSED_ENTRIES = 30;

export type TurnFilter = 'all' | 'current' | number;

export function filterLog(log: readonly LogEntry[], filter: TurnFilter, currentTurn: number): LogEntry[] {
  if (filter === 'all') return [...log];
  const turn = filter === 'current' ? currentTurn : filter;
  return log.filter((e) => e.turn === turn);
}

/** The turn filter's name for a turn: turn 0 holds the opening hands and mulligans. */
export function turnLabel(turn: number): string {
  return turn === 0 ? 'Before turn 1' : `Turn ${turn}`;
}

/** The lines that hold `query` (a card name or any words), ignoring case; every line when the query is blank. */
export function searchLog(log: readonly LogEntry[], query: string): LogEntry[] {
  const q = query.trim().toLowerCase();
  return q === '' ? [...log] : log.filter((e) => e.text.toLowerCase().includes(q));
}

/**
 * The log lines as plain text to paste into a message or a report: a heading with the app's version, whose screen it is, the turn and each player's
 * life, then one line per entry, oldest first ("T3  Alice casts Test Bear."). It holds only what `view.log` holds, which `viewFor` has already redacted
 * for the view's viewer (CR 400.2), so a copied log never names a card hidden from this screen.
 */
export function logAsText(view: GameView, entries: readonly LogEntry[], app: { version: string; commit: string | null } = APP): string {
  const viewer = view.players.find((p) => p.id === view.viewer);
  const active = view.players.find((p) => p.id === view.turn.activePlayer);
  const lines = [
    `FreeMTG ${app.version}${app.commit ? ` (build ${app.commit})` : ''}`,
    `Seen by: ${viewer ? viewer.name : 'a watcher (public cards only)'}`,
    `Turn ${view.turn.number}${active ? `, ${active.name}'s turn` : ''}. Life: ${view.players.map((p) => `${p.name} ${p.life}`).join(', ')}.`,
    `${entries.length} log line${entries.length === 1 ? '' : 's'}, oldest first:`,
    ...[...entries].sort((a, b) => a.seq - b.seq).map((e) => `T${e.turn}  ${stripRuleCitations(e.text)}`),
  ];
  return `${lines.join('\n')}\n`;
}

/** The line that starts a turn ("Turn 5: Two." or "Turn 5: Two (an extra turn)."), with the player whose turn it is. */
const TURN_START = /^Turn \d+: (.+?)(?: \(an extra turn\))?\.$/;

/**
 * Whose line it is, for the mark at its left edge: the player whose turn a turn-start line names, else the player whose name begins the line (the one who
 * acts: "Two casts Shock."). Null for a line that begins with something else (a card, a step). The longest name is tried first ("Player 10" before "Player 1").
 */
export function logActor(view: GameView, text: string): PlayerId | null {
  const turn = TURN_START.exec(text);
  const players = [...view.players].sort((a, b) => b.name.length - a.name.length);
  if (turn) return players.find((p) => p.name === turn[1])?.id ?? null;
  return players.find((p) => text.startsWith(`${p.name} `) || text.startsWith(`${p.name}'s `) || text.startsWith(`${p.name}:`))?.id ?? null;
}

/** Where a card the log names is best seen: on the battlefield, then on the stack, then elsewhere. */
const ZONE_RANK: Record<string, number> = { battlefield: 0, stack: 1, graveyard: 2, exile: 3, command: 4, hand: 5 };

/**
 * The cards a log line may name, by name: every card or token the viewer can see (never a hidden card, so a name in the log never shows a card the viewer
 * may not look at), one per name, the one in the most visible zone. The pattern finds those names in a line, the longest first ("Hill Giant" before "Giant").
 */
export function logCardNames(view: GameView): { byName: Map<string, ObjectId>; pattern: RegExp | null } {
  const best = new Map<string, { id: ObjectId; rank: number }>();
  for (const o of Object.values(view.objects)) {
    if (isHidden(o) || o.kind === 'ability' || !view.defs[o.defId]) continue;
    if (o.zone === 'hand' && view.viewer !== null && o.owner !== view.viewer) continue;
    const name = objectName(view, o.id);
    if (name.length < 3 || name === 'a card') continue;
    const rank = ZONE_RANK[o.zone] ?? 6;
    const had = best.get(name);
    if (!had || rank < had.rank) best.set(name, { id: o.id, rank });
  }
  const byName = new Map([...best].map(([n, b]) => [n, b.id]));
  if (byName.size === 0) return { byName, pattern: null };
  const escaped = [...byName.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return { byName, pattern: new RegExp(`(?<!\\w)(${escaped.join('|')})(?!\\w)`, 'g') };
}

/** A log line's text with each card name it holds made a hover target that shows the card in the zoom, and its {symbols} drawn as mana glyphs. */
function LogText({ text, names }: { text: string; names: ReturnType<typeof logCardNames> }) {
  const { setZoom } = useBoard();
  if (!names.pattern) return <SymbolText text={text} />;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(names.pattern)) {
    const id = names.byName.get(m[0]);
    if (id === undefined || m.index === undefined) continue;
    if (m.index > at) parts.push(<SymbolText key={`t${at}`} text={text.slice(at, m.index)} />);
    parts.push(
      <span
        key={m.index}
        className="log-card"
        data-log-object-id={id}
        tabIndex={0}
        onMouseEnter={(e) => setZoom(id, e.currentTarget)}
        onMouseLeave={() => setZoom(null)}
        onFocus={(e) => setZoom(id, e.currentTarget)}
        onBlur={() => setZoom(null)}
      >
        {m[0]}
      </span>,
    );
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push(<SymbolText key={`t${at}`} text={text.slice(at)} />);
  return <>{parts}</>;
}

/** Whose line it is, as the line shows it: the viewer's own, another player's, or neither. */
type LogMark = 'own' | 'other' | null;

const LogLine = memo(function LogLine({ entry, names, mark }: { entry: LogEntry; names: ReturnType<typeof logCardNames>; mark: LogMark }) {
  const turnStart = TURN_START.test(entry.text);
  return (
    <li
      className={`log-entry log-${entry.level ?? 'info'}${turnStart ? ' log-turn-start' : ''}${mark ? ` log-by-${mark}` : ''}`}
      data-seq={entry.seq}
    >
      {!turnStart && <span className="sr-only">Turn {entry.turn}: </span>}
      <span className="log-turn" title={`Turn ${entry.turn}`} aria-hidden="true">
        T{entry.turn}
      </span>
      <span className="log-text">
        <LogText text={stripRuleCitations(entry.text)} names={names} />
      </span>
    </li>
  );
});

/** The rail's Log button: opens and closes the log drawer. */
export function LogButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { view } = useBoard();
  return (
    <button type="button" className={`log-toggle${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls="game-log" onClick={onToggle}>
      Log <span className="log-count">{view.log.length}</span>
    </button>
  );
}

/**
 * The log drawer over the table stops above the prompt's action buttons drawn on the table (`.table-actions`, PromptActions.tsx) when it would cover
 * them, so the decision can still be answered with the log open. Measured again whenever the table or the buttons change size or the buttons change.
 */
export function keepClearOfActions(log: HTMLElement | null): (() => void) | undefined {
  const main = log?.parentElement;
  if (!log || !main) return undefined;
  const actions = main.querySelector<HTMLElement>('.table-actions');
  const fit = () => {
    log.style.bottom = '';
    if (!actions || actions.childElementCount === 0) return;
    const a = actions.getBoundingClientRect();
    const l = log.getBoundingClientRect();
    if (a.height === 0 || a.left >= l.right || l.left >= a.right || a.top >= l.bottom) return;
    log.style.bottom = `${Math.round(main.getBoundingClientRect().bottom - a.top + 8)}px`;
  };
  fit();
  if (typeof ResizeObserver === 'undefined') return undefined;
  const sizes = new ResizeObserver(fit);
  sizes.observe(main);
  if (actions) sizes.observe(actions);
  const changes = actions ? new MutationObserver(fit) : null;
  if (actions) changes!.observe(actions, { childList: true, subtree: true });
  return () => {
    sizes.disconnect();
    changes?.disconnect();
  };
}

export function GameLog({ onClose }: { onClose?: () => void }) {
  const { view, watching } = useBoard();
  const [filter, setFilter] = useState<TurnFilter>('all');
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  // Collapsed, the latest entries are shown; once the reader scrolls down into them, the oldest line shown stays the oldest shown, so new lines coming in
  // at the top don't push the line being read out of the list. Back at the top, the list follows the latest entries again.
  const [readFrom, setReadFrom] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const turns = logTurns(view);
  const entries = searchLog(filterLog(view.log, filter, view.turn.number), query).reverse();
  const shown = expanded ? entries : readFrom !== null ? entries.filter((e) => e.seq >= readFrom) : entries.slice(0, COLLAPSED_ENTRIES);
  // The card names change only when a card the viewer can see comes or goes: keep the same object until then, so unchanged lines are not drawn again.
  const namesKept = useRef<{ key: string; names: ReturnType<typeof logCardNames> } | null>(null);
  const names = useMemo(() => {
    const next = logCardNames(view);
    const key = [...next.byName].join('|');
    if (namesKept.current?.key === key) return namesKept.current.names;
    namesKept.current = { key, names: next };
    return next;
  }, [view]);
  const markOf = (e: LogEntry): LogMark => {
    if (view.viewer === null) return null;
    const actor = logActor(view, e.text);
    return actor === null ? null : actor === view.viewer ? 'own' : 'other';
  };
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => keepClearOfActions(ref.current), [view]);
  // Opened from the Log button: the keyboard goes on inside the log (it sits elsewhere in the page order). Escape or the close button closes it and gives
  // the focus back to the Log button.
  useEffect(() => {
    if (document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('log-toggle')) ref.current?.focus({ preventScroll: true });
  }, []);
  const copy = () => {
    const text = logAsText(view, entries);
    const n = entries.length;
    const what = filter === 'all' && query.trim() === '' ? `all ${n} line${n === 1 ? '' : 's'}` : `the ${n} line${n === 1 ? '' : 's'} shown by the filter`;
    const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clip) {
      setCopied('This browser cannot copy. Use Report a bug in the game menu to save a file instead.');
      return;
    }
    clip.writeText(text).then(
      () => setCopied(`Copied ${what}, with the version and turn. Paste it anywhere. Only what this screen can see.`),
      () => setCopied('Could not copy: the browser said no. Use Report a bug in the game menu to save a file instead.'),
    );
  };
  const close = onClose
    ? () => {
        onClose();
        document.querySelector<HTMLElement>('.log-toggle')?.focus({ preventScroll: true });
      }
    : undefined;
  return (
    <section
      ref={ref}
      id="game-log"
      className={`game-log${expanded ? ' is-expanded' : ''}`}
      aria-label="Game log"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !close) return;
        e.preventDefault(); // not also the prompt's Escape (cancel)
        e.stopPropagation();
        close();
      }}
    >
      <div className="log-header">
        <h2 className="panel-title">Log</h2>
        <label className="log-filter">
          <span className="sr-only">Show turn</span>
          <select
            aria-label="Filter log by turn"
            value={String(filter)}
            onChange={(e) => {
              const v = e.target.value;
              setFilter(v === 'all' || v === 'current' ? v : Number(v));
              setReadFrom(null);
            }}
          >
            <option value="all">All turns</option>
            <option value="current">This turn</option>
            {turns.map((t) => (
              <option key={t} value={String(t)}>
                {turnLabel(t)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="log-expand" aria-expanded={expanded} onClick={() => {
            setExpanded(!expanded);
            setReadFrom(null);
          }}>
          {expanded ? 'Less' : 'More'}
        </button>
        {onClose && (
          <button type="button" className="log-close" aria-label="Close the log" onClick={close}>
            <span aria-hidden="true">×</span> Close
          </button>
        )}
      </div>
      <input
        type="search"
        className="log-search"
        aria-label="Find a card or words in the log"
        placeholder="Find a card or words…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setReadFrom(null);
        }}
      />
      <div className="log-copy-row">
        <button type="button" className="log-copy" disabled={entries.length === 0} onClick={copy}>
          Copy as text
        </button>
        <span className="muted log-copy-note" role="status">
          {copied}
        </span>
      </div>
      {view.viewer !== null && (
        <p className="log-legend">
          <span className="log-key log-by-own">{watching ? `${playerName(view, view.viewer)}'s lines` : 'Your lines'}</span>
          <span className="log-key log-by-other">Other players&apos; lines</span>
          <span className="log-key-turn">A band starts each turn</span>
        </p>
      )}
      {query.trim() !== '' && (
        <p className="muted log-matches">
          {entries.length === 0 ? `No line mentions "${query.trim()}".` : `${entries.length} line${entries.length === 1 ? '' : 's'} mention "${query.trim()}".`}
        </p>
      )}
      {shown.length === 0 ? (
        query.trim() === '' && <p className="muted">Nothing yet.</p>
      ) : (
        <ol
          className="log-list"
          onScroll={(e) => {
            if (expanded) return;
            const down = e.currentTarget.scrollTop > 4;
            if (down && readFrom === null) setReadFrom(shown[shown.length - 1]!.seq);
            else if (!down && readFrom !== null) setReadFrom(null);
          }}
        >
          {shown.map((e) => (
            <LogLine key={e.seq} entry={e} names={names} mark={markOf(e)} />
          ))}
        </ol>
      )}
      {!expanded && entries.length > shown.length && <p className="muted">{entries.length - shown.length} older entries hidden.</p>}
    </section>
  );
}
