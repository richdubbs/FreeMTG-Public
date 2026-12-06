/**
 * What the other players declined, above the prompt: no attack (CR 508.8), no blocks (CR 509.1), a payment not made ("unless that player pays", Mana Leak,
 * Rhystic Study, ward, punisher choices: CR 118.12, 608.2d), a "may" answered no, and the opening hand kept or sent back (CR 103.5). Each of these changes
 * nothing on the board, so with the computer answering at once the player saw only "Waiting for Computer" for a moment and could not tell what it chose.
 * Lines are read from the view's log, so they say exactly what the log says. Kept from the start of the viewer's previous turn (the opening hands while the
 * viewer has had no turn), so a no-block after the viewer's attack is still named when their next turn begins; a line from an earlier turn carries its turn
 * number. A no-block is named only after the viewer's own attack. A line said again (the same no-block every turn) is shown once, at its newest; at most 3 lines, newest first.
 */
import type { GameView, LogEntry } from '@openmtg/engine';

/** The engine's lines for a choice not to act (core/combat.ts, effects/handlers/pay.ts, effects/handlers/control.ts, core/mulligans.ts). */
const DECLINED: readonly RegExp[] = [
  / declares no attackers\.$/,
  / declares no blockers\.$/,
  / doesn't pay /,
  / can't pay /,
  / chooses not to: /,
  / keeps\.$/,
  / takes mulligan number \d+/,
];

const TURN_START = /^Turn (\d+): (.+?)(?: \(an extra turn\))?\.$/;

/** A no-block only on the viewer's own turns (their attack); with several opponents, the fights between the others would crowd it. */
function isOthersDecline(view: GameView, e: LogEntry, mine: readonly number[]): boolean {
  if (!DECLINED.some((re) => re.test(e.text))) return false;
  const myTurn = mine.includes(e.turn) || (e.turn === view.turn.number && view.turn.activePlayer === view.viewer);
  if (/ declares no blockers\.$/.test(e.text) && !myTurn) return false;
  return view.players.some((p) => p.id !== view.viewer && e.text.startsWith(`${p.name} `));
}

/** The turns the viewer took, from the "Turn N: Name." lines. */
function myTurns(view: GameView, myName: string): number[] {
  return view.log.filter((e) => TURN_START.exec(e.text)?.[2] === myName).map((e) => e.turn);
}

/** The first turn whose lines are kept: the viewer's previous turn when it is their turn now, else their latest turn; 0 before they have had one. */
function firstTurn(view: GameView, mine: readonly number[]): number {
  const now = view.turn.number;
  const earlier = mine.filter((t) => (view.turn.activePlayer === view.viewer ? t < now : t <= now));
  return earlier.length ? Math.max(...earlier) : 0;
}

/** The other players' declines since the viewer's previous turn (newest first, repeats once, at most `max`). None for a spectator. */
export function declineLines(view: GameView, max = 3): string[] {
  const me = view.players.find((p) => p.id === view.viewer);
  if (!me) return [];
  const mine = myTurns(view, me.name);
  const from = firstTurn(view, mine);
  const out: string[] = [];
  for (const e of [...view.log].reverse()) {
    if (e.turn < from || !isOthersDecline(view, e, mine)) continue;
    const text = e.turn === view.turn.number ? e.text : e.turn === 0 ? `Before turn 1: ${e.text}` : `Turn ${e.turn}: ${e.text}`;
    if (out.some((t) => t.endsWith(e.text))) continue;
    out.push(text);
    if (out.length >= max) break;
  }
  return out;
}

export function DeclineNotice({ view }: { view: GameView }) {
  if (view.result) return null;
  const lines = declineLines(view);
  if (lines.length === 0) return null;
  return (
    <div className="game-reveal" role="status" aria-label="What other players chose not to do">
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
    </div>
  );
}
