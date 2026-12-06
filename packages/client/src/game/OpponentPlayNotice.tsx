/**
 * What the other players cast and activated this turn, above the prompt, when the board does not animate (Settings "Animation speed: Off", or a player
 * who prefers reduced motion). With animations on, a spell the computer casts and that resolves inside one change (every player passed at once: the smart
 * auto-pass, engine core/turn.ts `shouldAutoPass`) stands on the stack for a moment with its targets glowing (board/fx/Animator.ts `dwell`); without
 * animations that change is shown at once, so the spell was never on screen and only the log named it. This notice repeats the cast and activate lines
 * of the other players since the viewer's last turn, and their attack declarations (CR 601.2, 602.2, 508.1; newest first, `opponentPlayLines`). Read only
 * from the view's log, so it names exactly what that player's log names. The turn before always counts: the computer's turn, and an ability it used at
 * the end of the viewer's turn, pass with no stop for the viewer, so they stay through the viewer's next turn.
 * Their triggered abilities put on the stack (CR 603.3) are named the same way: with no animation a trigger that resolves while everyone passes is never
 * on screen either. When those turns hold more lines than the notice shows, a last line says how many earlier ones are left out and that the Log has them.
 */
import type { GameView, LogEntry } from '@openmtg/engine';

/**
 * A log line for a spell cast (CR 601.2), an ability activated (CR 602.2) or a triggered ability put on the stack (CR 603.3) by a player other than the
 * viewer.
 */
export function isOtherPlayersPlay(view: GameView, e: LogEntry): boolean {
  if (e.level !== 'action' || !(e.rules ?? []).some((r) => r === 'CR 601.2' || r === 'CR 602.2' || r === 'CR 603.3')) return false;
  return view.players.some(
    (p) =>
      p.id !== view.viewer &&
      (e.text.startsWith(`${p.name} casts `) || e.text.startsWith(`${p.name} activates `) || (e.text.startsWith(`${p.name} puts `) && e.text.includes('triggered ability'))),
  );
}

/** A log line for another player's attack declaration (CR 508.1): "Computer attacks with Goblin Piker (Player 1)." */
function isOtherPlayersAttack(view: GameView, e: LogEntry): boolean {
  if (e.level !== 'action' || !(e.rules ?? []).includes('CR 508.1')) return false;
  return view.players.some((p) => p.id !== view.viewer && e.text.startsWith(`${p.name} attacks with `));
}

/** A log line for another player's block declaration (CR 509.1): "Computer blocks: Phyrexian Walker blocks Memnite; ...". */
function isOtherPlayersBlock(view: GameView, e: LogEntry): boolean {
  if (e.level !== 'action' || !(e.rules ?? []).includes('CR 509.1')) return false;
  return view.players.some((p) => p.id !== view.viewer && e.text.startsWith(`${p.name} blocks: `));
}

/**
 * The number of the viewer's last turn before this one (0 when they have had none): the log's "Turn 7: Bob." line. With three or four players the other
 * players take several turns in a row, so the notice keeps everything since then, and the viewer's own turn begins with what each of them did.
 */
export function viewersLastTurn(view: GameView): number {
  const me = view.players.find((p) => p.id === view.viewer);
  if (!me) return view.turn.number - 1;
  let last = 0;
  for (const e of view.log) {
    const m = /^Turn (\d+): (.*?)(?: \(an extra turn\))?\.$/.exec(e.text);
    if (m && m[2] === me.name && Number(m[1]) < view.turn.number) last = Math.max(last, Number(m[1]));
  }
  return last;
}

/**
 * The other players' spells, abilities and attacks since the viewer's last turn, and at least this turn's and the turn before's (newest first, at most `max`: 3, and one more for each other player beyond the
 * first). None for a view of no player (a spectator sees the board only).
 */
export function opponentPlayLines(view: GameView, max = playLinesShown(view)): string[] {
  return opponentPlayHistory(view).slice(-max).reverse();
}

/** How many lines the notice shows: 3, and one more for each other player beyond the first. */
const playLinesShown = (view: GameView): number => Math.max(3, view.players.length + 1);

/** All the other players' lines since the viewer's last turn, and at least this turn's and the turn before's, oldest first. */
export function opponentPlayHistory(view: GameView): string[] {
  if (view.viewer === null) return [];
  const since = viewersLastTurn(view);
  const from = since > 0 ? Math.min(since, view.turn.number - 2) : view.turn.number - 2;
  return view.log
    .filter((e) => e.turn > from && (isOtherPlayersPlay(view, e) || isOtherPlayersAttack(view, e) || isOtherPlayersBlock(view, e)))
    .map((e) => (e.turn === view.turn.number ? e.text : `Turn ${e.turn}: ${e.text}`));
}

/** The last line when `hidden` earlier lines are left out of the notice. */
export function moreInLogLine(hidden: number): string {
  return `${hidden === 1 ? '1 earlier play' : `${hidden} earlier plays`} since your last turn not shown here: open the Log to read them.`;
}

/** `except`: lines another notice already shows (the hot-seat "While you were away" list, game/AwayNotice.tsx), not repeated here. */
export function OpponentPlayNotice({ view, except = [] }: { view: GameView; except?: readonly string[] }) {
  if (view.result) return null;
  const all = opponentPlayHistory(view).filter((t) => !except.includes(t));
  if (all.length === 0) return null;
  const lines = all.slice(-playLinesShown(view)).reverse();
  const hidden = all.length - lines.length;
  return (
    <div className="game-reveal" role="status" aria-label="Played by other players since your last turn">
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
      {hidden > 0 && <p className="game-reveal-line game-reveal-more">{moreInLogLine(hidden)}</p>}
    </div>
  );
}
