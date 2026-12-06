/**
 * What waits for the viewer's next spell this turn ("the next instant or sorcery spell you cast this turn costs {1} less to cast", "the next spell you cast this
 * turn can't be countered", CR 601.2f, 611.2), named above the prompt until a spell uses it up. Read only from the view (`turn.nextSpell`).
 */
import { formatManaCost } from '@openmtg/engine';
import { useContext } from 'react';
import { BoardContext } from './context';
import { objectName } from './model';

type Rider = NonNullable<import('@openmtg/engine').GameView['turn']['nextSpell']>[number];

function riderWords(r: Rider): string {
  switch (r.rider) {
    case 'reduce':
      return r.mana ? `costs ${formatManaCost(r.mana)} less to cast` : 'costs less to cast';
    case 'free':
      return 'can be cast without paying its mana cost';
    case 'life':
      return 'can be cast by paying life equal to its mana value instead of its mana cost';
    case 'flash':
      return 'can be cast as though it had flash';
    case 'keyword':
      return `has ${r.keyword?.keyword ?? 'a keyword'}`;
    case 'enters':
      return 'enters with additional counters';
    case 'handInstead':
      return 'goes to your hand instead of your graveyard as it resolves';
    case 'cantBeCountered':
      return 'can\'t be countered';
    case 'anyTypeChoice':
      return 'can be paid with mana of any type';
    default:
      return 'gets a bonus';
  }
}

function spellWords(r: Rider): string {
  const types = (r.filter as { types?: string[] } | undefined)?.types;
  if (r.filter === undefined) return 'spell';
  if (types?.length) return `${types.map((t) => t.toLowerCase()).join(' or ')} spell`;
  return 'matching spell';
}

export function NextSpellNotice() {
  // Outside a board (a game screen drawn with another board) there is nothing to read.
  const view = useContext(BoardContext)?.view;
  const viewer = view?.viewer ?? null;
  if (!view || viewer === null || view.result) return null;
  const riders = (view.turn.nextSpell ?? []).filter((r) => r.player === viewer);
  if (riders.length === 0) return null;
  return (
    <div className="game-reveal game-next-spell" role="status" aria-label="Your next spell this turn">
      {riders.map((r, i) => (
        <p key={i} className="game-reveal-line">
          Your next {spellWords(r)} this turn{r.lasting ? ' (and each later one)' : ''} {riderWords(r)}
          {r.sourceId !== undefined ? ` (${objectName(view, r.sourceId)})` : ''}.
        </p>
      ))}
    </div>
  );
}
