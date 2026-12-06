/**
 * CR 702.139a: a player's revealed companion beside their piles, for every viewer (it is revealed before the game begins, CR 103.2b, so it is public:
 * `PlayerState.companion` and its definition are in every view). It is outside the game (CR 400.11), so it is drawn by the board's card renderer in a dashed
 * frame (like a commander away from the command zone), with where it is: outside the game, or in the game since the turn its owner paid {3} to put it into
 * their hand (CR 116.2g: once per game; CR 702.139c: it stays in the game). The special action itself is a button of the priority prompt (the board never
 * acts on the game). Nothing is drawn for a player without a companion.
 */
import type { PlayerState } from '@openmtg/engine';
import { useBoard } from './context';
import { useMarkHelp } from './markHelp';

export function companionWhere(player: PlayerState): string {
  const rec = player.companion;
  if (!rec) return '';
  return rec.inHand === undefined ? 'Companion: outside the game' : `Companion: put into the hand on turn ${rec.inHand}`;
}

export function CompanionSlot({ player }: { player: PlayerState }) {
  const board = useBoard();
  const rec = player.companion;
  const def0 = rec ? board.view.defs[rec.defId] : undefined;
  const now =
    rec === undefined
      ? undefined
      : rec.inHand === undefined
      ? `${def0?.name ?? 'It'} is still outside the game.`
      : `${def0?.name ?? 'It'} was put into the hand on turn ${rec.inHand} and stays in the game.`;
  const help = useMarkHelp(now === undefined ? undefined : { companion: now });
  if (!rec) return null;
  const def = board.view.defs[rec.defId] ?? null;
  const name = def?.name ?? 'Companion';
  const where = companionWhere(player);
  return (
    <div className="companion-slot commander-slot is-away" role="group" aria-label={`${player.name}'s companion, ${name}: ${where}`} data-companion={rec.defId} data-player-id={player.id}>
      <span className="command-card">
        <span className="command-card-away companion-card" aria-hidden="true">
          {board.renderCard({ def, face: 0, chars: null, size: 'small', faceDown: false, owner: player.id })}
        </span>
      </span>
      <span className="commander-info">
        <button className="commander-where companion-where" {...help.mark('companion')}>
          {rec.inHand === undefined ? 'Companion (outside the game)' : `Companion (in the game, turn ${rec.inHand})`}
        </button>
      </span>
      {help.note}
    </div>
  );
}
