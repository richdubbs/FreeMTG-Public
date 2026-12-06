/**
 * "Since your last turn": in a game of three or more players, at the start of the viewer's turn (beginning phase and first main phase), one line per
 * turn the others took since the viewer's previous turn: what that player cast and how many creatures attacked the viewer. With three opponents
 * acting in a row the board changes a lot between two of your turns; this repeats the turn's log lines in short (CR 601.2, 508.1), so it names
 * exactly what that player's log names.
 */
import type { GameView, LogEntry } from '@openmtg/engine';

const TURN_LINE = /^Turn (\d+): (.+?)( \(an extra turn\))?\.$/;

/** The spell's words of a "casts" line, without its targets and extras: "Toxic Deluge with X = 3", "Zurgo Helmsmasher from the command zone". */
function spellWords(text: string, name: string): string {
  let rest = text.slice(`${name} casts `.length).replace(/\.$/, '');
  for (const cut of [' targeting ', ' choosing ', ' (']) {
    const i = rest.indexOf(cut);
    if (i > 0) rest = rest.slice(0, i);
  }
  return rest.length > 50 ? `${rest.slice(0, 49)}…` : rest;
}

/** One line per other player's turn since the viewer's last turn; none outside the start of the viewer's own turn, in a two-player game, or for a spectator. */
export function roundSummaryLines(view: Pick<GameView, 'viewer' | 'players' | 'turn' | 'log' | 'result'>): string[] {
  const me = view.players.find((p) => p.id === view.viewer);
  if (!me || view.result || view.players.length < 3 || view.turn.activePlayer !== me.id) return [];
  if (!['untap', 'upkeep', 'draw', 'main1'].includes(view.turn.step)) return [];
  // The turns since the viewer's previous turn, with whose they were, from the "Turn N: Name." lines
  const turns: { n: number; name: string; entries: LogEntry[] }[] = [];
  for (const e of view.log) {
    const m = e.turn < view.turn.number ? TURN_LINE.exec(e.text) : null;
    if (m) {
      if (m[2] === me.name) turns.length = 0;
      else turns.push({ n: Number(m[1]), name: m[2]!, entries: [] });
      continue;
    }
    const t = turns[turns.length - 1];
    if (t && e.turn === t.n) t.entries.push(e);
  }
  if (turns.length === 0 || !view.log.some((e) => e.turn < view.turn.number && TURN_LINE.exec(e.text)?.[2] === me.name)) return [];
  return turns.flatMap((t) => [summaryOf(t, me.name), ...outLines(t.entries, view.players)]);
}

/**
 * The players who lost or conceded in that turn (the log's "Name loses the game: reason." line, CR 104.3): their cards left the game with them
 * (CR 800.4a), so the board changed a lot, and the name plate's "Out" is easy to miss.
 */
function outLines(entries: LogEntry[], players: Pick<GameView, 'players'>['players']): string[] {
  const out: string[] = [];
  for (const e of entries) {
    const m = /^(.+?) loses the game: (.+)\.$/.exec(e.text);
    if (!m || !players.some((p) => p.name === m[1])) continue;
    const why = m[2]!;
    out.push(why === 'conceded' ? `${m[1]} conceded and is out of the game.` : /^(has|attempted) /.test(why) ? `${m[1]} ${why}, and is out of the game.` : `${m[1]} is out of the game: ${why}.`);
  }
  return out;
}

function summaryOf(t: { name: string; entries: LogEntry[] }, myName: string): string {
  const casts = t.entries.filter((e) => e.level === 'action' && e.text.startsWith(`${t.name} casts `)).map((e) => spellWords(e.text, t.name));
  const atMe = t.entries
    .filter((e) => e.level === 'action' && e.text.startsWith(`${t.name} attacks with `))
    .reduce((n, e) => n + [`(${myName})`, `(${myName}, goaded by `, `(attacking ${myName})`, `(attacking ${myName}, goaded by `].reduce((k, mark) => k + e.text.split(mark).length - 1, 0), 0); // "(attacking Dan, goaded by Bob)": a goaded attacker
  // "3 × Bears (attacking Ann)": a part of the attack line with a count stands for that many attackers (core/combat.ts groupedParts)
  const grouped = t.entries
    .filter((e) => e.level === 'action' && e.text.startsWith(`${t.name} attacks with `))
    .reduce((n, e) => n + [...e.text.matchAll(/(?:with |, )(\d+) × [^(]*\(([^)]*)\)/g)].filter((m) => [myName, `attacking ${myName}`].includes(m[2]!.split(', goaded by ')[0]!)).reduce((k, m) => k + Number(m[1]) - 1, 0), 0);
  const parts = [casts.length > 0 ? `cast ${casts.join(', ')}` : 'cast nothing', atMe + grouped > 0 ? `attacked you with ${atMe + grouped} creature${atMe + grouped === 1 ? '' : 's'}` : null];
  return `${t.name}: ${parts.filter((x) => x !== null).join('; ')}.`;
}

export function RoundSummaryNotice({ view }: { view: GameView }) {
  const lines = roundSummaryLines(view);
  if (lines.length === 0) return null;
  return (
    <div className="game-reveal" role="status" aria-label="Since your last turn">
      <p className="game-reveal-line">Since your last turn:</p>
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
    </div>
  );
}
