/**
 * M11-2 (docs/design/m11-commander.md 5.2): a player's commanders beside their piles, in place of the plain command pile (PlayerPanel.tsx `Piles`; emblems
 * and other command zone objects keep that pile). Each commander (CR 903.3; two with partners, CR 702.124) shows:
 *  - its card, drawn by the board's own card picture (`CardSlot` while it is in the command zone: zoom, the playable glow, a click opens its actions like
 *    any card; the board's card renderer otherwise, in a dashed frame, never dimmed), so the artist credit and the player's images come with it;
 *  - where it is, only as far as the viewer can see it (board/commander.ts: a commander in a hidden zone is "out of sight", CR 400.2);
 *  - its commander tax (CR 903.8, 702.124d: each commander counts only its own casts);
 *  - a Cast button while the engine lists the cast (its mana cost plus the tax, the total the engine asks for, CR 601.2f), or the engine's own label for
 *    another action of the commander there (commander ninjutsu, CR 702.49d). The button reports a click on the commander's object, exactly like clicking
 *    the card: the priority prompt does it (one action) or opens its list (several). The board itself never acts on the game.
 * Nothing at all is drawn outside a Commander game (no `PlayerState.commanders`).
 */
import { useMemo } from 'react';
import type { ManaCost, PlayerState } from '@openmtg/engine';
import { CardSlot } from './CardSlot';
import { commanderInfos, commanderWhere, deckIdentity, deckIdentityWords, type CommanderInfo } from './commander';
import { useBoard } from './context';
import { ManaCostView } from './ManaSymbols';
import { useMarkHelp } from './markHelp';

export function CommandZone({ player }: { player: PlayerState }) {
  const { view, legalActions } = useBoard();
  const infos = useMemo(() => commanderInfos(view, player, legalActions), [view, player, legalActions]);
  const identity = deckIdentity(player);
  if (infos.length === 0) return null;
  return (
    <div className="command-zone" role="group" aria-label={`${player.name}'s command zone`} title="Command zone" data-player-id={player.id}>
      {infos.map((info) => (
        <CommanderSlot key={info.rec.card} info={info} owner={player.id} />
      ))}
      {identity && (
        <span className="commander-identity" aria-label={`Deck color identity: ${deckIdentityWords(identity)}`}>
          <span className="commander-identity-label">Colors</span>
          {identity.length > 0 ? <ManaCostView cost={identity.map((color) => ({ kind: 'colored' as const, color }))} /> : <ManaCostView cost={[{ kind: 'colorless' }]} />}
        </span>
      )}
    </div>
  );
}

function CommanderSlot({ info, owner }: { info: CommanderInfo; owner: PlayerState['id'] }) {
  const board = useBoard();
  const { view, interaction } = board;
  const def = view.defs[info.rec.defId] ?? null;
  const home = info.zone === 'command' && info.object !== undefined;
  const where = commanderWhere(info, view.viewer, (id) => view.players.find((p) => p.id === id)?.name ?? 'another player');
  const help = useMarkHelp();
  const taxCost: ManaCost = [{ kind: 'generic', amount: info.tax }];
  // The tax is paid only for a cast from the command zone (CR 903.8): a commander cast from anywhere else costs what its card says.
  const object = info.object;
  // Only while it is in the command zone: elsewhere (the battlefield, a hand) the card itself is clicked there, and its abilities' long labels would not fit here.
  const canClick = home && object !== undefined && info.actions.length > 0 && interaction.onObjectClick !== undefined;
  const cast = info.actions.length === 1 && info.actions[0]!.kind === 'cast' ? info.actions[0]! : undefined;
  return (
    <div className={`commander-slot${home ? ' is-home' : ' is-away'}`} data-commander-card={info.rec.card} aria-label={`${info.name}: ${where}`} role="group">
      <span className="command-card">
        {home ? (
          <CardSlot id={object!.id} size="small" markers={false} />
        ) : (
          <span className="command-card-away" aria-hidden="true">
            {board.renderCard({ def, face: 0, chars: null, size: 'small', faceDown: false, owner })}
          </span>
        )}
      </span>
      <span className="commander-info">
        <span className="commander-where">{where}</span>
        <button className="commander-tax stat-mark" {...help.mark('commanderTax')}>
          Tax {info.tax > 0 ? <ManaCostView cost={taxCost} /> : '0'}
        </button>
        {help.note}
        {canClick && (
          <button
            type="button"
            className="commander-cast"
            title={info.actions.map((a) => a.label).join('; ')}
            onClick={(e) => {
              e.stopPropagation();
              interaction.onObjectClick!(object.id);
            }}
          >
            {cast ? (
              <>
                Cast <ManaCostView cost={def?.faces[0]?.manaCost ?? null} />
                {home && info.tax > 0 && (
                  <>
                    {' + '}
                    <ManaCostView cost={taxCost} /> tax
                  </>
                )}
              </>
            ) : info.actions.length === 1 ? (
              info.actions[0]!.label
            ) : (
              `Cast or use (${info.actions.length})`
            )}
          </button>
        )}
      </span>
    </div>
  );
}
