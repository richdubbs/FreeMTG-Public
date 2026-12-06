/**
 * A proposed draw by loop (CR 733.4, 104.4b): another player says the game is in a loop that no player will stop. This player accepts the draw, or declines
 * and plays on (the proposal then ends and the proposer has priority again). The game is a draw only when every other player accepts. Never cancellable.
 */
import { playerName } from './names';
import { PromptActions } from './PromptActions';
import type { PromptProps } from './types';

export function DrawOfferPrompt({ d, view, answer, busy }: PromptProps<'drawOffer'>) {
  return (
    <>
      <p className="prompt-heading">{playerName(view, d.proposer)} proposes a draw</p>
      <p className="prompt-hint">
        The game is in a loop that no player will stop. Accept to end the game in a draw, or decline to play on.
      </p>
      <PromptActions>
        <button type="button" disabled={busy} onClick={() => answer({ kind: 'drawOffer', accept: true })}>
          Accept the draw
        </button>
        <button type="button" className="button-primary" disabled={busy} onClick={() => answer({ kind: 'drawOffer', accept: false })}>
          Decline
        </button>
      </PromptActions>
    </>
  );
}
