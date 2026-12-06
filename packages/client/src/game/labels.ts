/** Display text for steps, players and results (shared by the game screens and Settings). */
import type { GameResult, GameView, PlayerId } from '@openmtg/engine';

export { STEP_LABELS } from '@openmtg/play/stepLabels';

export function playerName(view: Pick<GameView, 'players'>, id: PlayerId | null | undefined): string {
  if (!id) return 'nobody';
  return view.players.find((p) => p.id === id)?.name ?? id;
}

/** "Alice wins" or "The game is a draw" (CR 104.4a). */
export function resultHeadline(view: Pick<GameView, 'players'>, result: GameResult): string {
  return result.winner === null ? 'The game is a draw' : `${playerName(view, result.winner)} wins`;
}

/**
 * A loss reason said to the player who lost (CR 704.5a-c, 704.6c): the engine's reasons are third person for the log ("has 0 or less life",
 * "attempted to draw from an empty library"), so "You lost: has 0 or less life" becomes "You lost: you have 0 or less life". A reason that names a
 * source ("Door to Nothingness's effect", CR 104.3e) is kept. Pure.
 */
export function yourLossReason(reason: string): string {
  if (/^has\b/.test(reason)) return reason.replace(/^has\b/, 'you have');
  if (/^(attempted|was|lost|drew)\b/.test(reason)) return `you ${reason.replace(/^was\b/, 'were')}`;
  return reason;
}

/**
 * Why a game ended, for the result across the table (CR 104.3a, 104.4a, 704.5a-c, 704.6c). The engine's reason for a two-player game names only who is
 * left ("Alice is the last player remaining") or says "all players lost simultaneously"; this names who lost and how instead: "Bob has 0 or less life",
 * "Bob conceded", "Alice and Bob have 0 or less life"... A win by an effect (Thassa's Oracle) and a multiplayer game keep the engine's reason. Pure.
 */
export function resultWhy(view: Pick<GameView, 'players' | 'options'>, result: GameResult): string {
  if (view.options.multiplayer !== undefined || !/last player remaining$|lost simultaneously$/.test(result.reason)) return result.reason;
  const parts = view.players.flatMap((p) => {
    if (p.conceded) return [`${playerName(view, p.id)} conceded`];
    if (p.lostReason && !/won the game$/.test(p.lostReason)) return [`${playerName(view, p.id)} ${p.lostReason}`];
    return [];
  });
  if (parts.length === 0) return result.reason;
  return result.winner === null ? `both players lost at once: ${parts.join('; ')}` : parts.join('; ');
}
