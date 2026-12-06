/**
 * Plain next-step line for the player whose turn it is, shown under the priority question: in the second main phase, passing priority with an empty
 * stack ends the turn (CR 117.3d, 500.2).
 */
import type { GameView, PlayerId } from '@openmtg/engine';

/** In the player's own second main phase with an empty stack: what Pass priority does next. Null otherwise. */
export function turnStepHint(view: GameView, player: PlayerId): string | null {
  if (view.turn.activePlayer !== player || view.zones.stack.length > 0) return null;
  if (view.turn.step === 'main2') return 'Done with this turn? Press Pass priority to end it.';
  return null;
}
