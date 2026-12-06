/**
 * M12-4a (docs/design/m12-multiplayer.md 5.2 "One focused opponent"): an opponent who is not the focused one, as a strip along the top of the table: their
 * identity disc (life, commander damage, counters), the counts of their hand, library, graveyard and exile, and a single row of their creatures (the main line,
 * compact faces; the zoom still shows each whole card). Clicking the strip (anywhere but a card or a choosable disc) brings that opponent forward.
 */
import type { CSSProperties, MouseEvent } from 'react';
import type { PlayerState } from '@openmtg/engine';
import { rowUnits } from '../Battlefield';
import { CardSlot } from '../CardSlot';
import { CompactContext, useBoard } from '../context';
import { battlefieldRows, cardCount, collapseTokenRuns } from '../model';
import { commanderInfos, commanderStripLine, deckIdentity, deckIdentityWords } from '../commander';
import { ManaCostView } from '../ManaSymbols';
import { PlayerPanel } from '../PlayerPanel';
import { LOW_LIBRARY } from '../PlayerPanel';
import { useRowScroll } from '../rowScroll';
import { placementLabel } from './seats';

export function OpponentStrip({ player, onFocus }: { player: PlayerState; onFocus: (id: string) => void }) {
  const board = useBoard();
  const { view } = board;
  const id = player.id;
  const { creatures } = battlefieldRows(view, id);
  const stackedCreatures = collapseTokenRuns(creatures, {
    selected: board.selected,
    selectable: board.selectable,
    playable: board.playable,
    targeted: board.targeted,
    marks: board.interaction.marks,
  });
  const units = rowUnits(stackedCreatures.map((s) => s.card)).toFixed(2);
  const out = placementLabel(view, id);
  const hand = view.zones.hand[id]?.length ?? 0;
  const library = view.zones.library[id]?.length ?? 0;
  // CR 406: the cards this player owns in exile (one shared zone), as the full piles count them
  const exile = view.zones.exile.filter((o) => view.objects[o]?.owner === id).length;
  const graveyard = view.zones.graveyard[id]?.length ?? 0;
  // The strip has no piles: cards in this opponent's graveyard or exile that the viewer may use or must choose now (a target in a graveyard, CR 115.1; a
  // card cast from another player's graveyard or exile, CR 601.3) are counted here, so they are found without bringing the opponent forward first.
  const piles = [...(view.zones.graveyard[id] ?? []), ...view.zones.exile.filter((o) => view.objects[o]?.owner === id)];
  const pileUsable = piles.filter((o) => board.playable.has(o) || board.manaOnly.has(o)).length;
  const pileChoosable = piles.filter((o) => board.selectable.has(o) || board.selected.has(o)).length;
  // CR 903.6, 903.8: each commander's place and tax are public; the strip has no command zone panel, so it says them in words
  const commanders = commanderInfos(view, player).map((c) => commanderStripLine(c, view.viewer, (id) => view.players.find((p) => p.id === id)?.name ?? 'another player'));
  // CR 903.4c: the deck's color identity (both partners' colors together)
  const identity = deckIdentity(player);
  const rowRef = useRowScroll([stackedCreatures.length, units]);
  const click = (e: MouseEvent) => {
    if ((e.target as Element).closest('.board-card, .player-panel.hl-selectable, .player-panel.hl-selected, button, [role="button"], [role="dialog"]')) return;
    onFocus(id);
  };
  return (
    <section className={`opponent-strip${player.hasLost ? ' is-out' : ''}`} data-player-id={id} aria-label={`${player.name} (strip)`} onClick={click}>
      <button type="button" className="strip-focus" onClick={() => onFocus(id)} title={`Bring ${player.name} forward`}>
        Focus
      </button>
      <PlayerPanel player={player} position="top" />
      <div className="strip-counts">
        <span title="Cards in hand">Hand {hand}</span>
        <span title="Cards in library" className={library <= LOW_LIBRARY && !view.result ? 'strip-low-library' : undefined}>
          Lib {library}
          {library <= LOW_LIBRARY && !view.result ? (library === 0 ? ' (empty)' : ' (low)') : ''}
        </span>
        <span title="Cards in graveyard">GY {graveyard}</span>
        {pileUsable > 0 && (
          <span className="zone-flag strip-pile-flag" title="Cards in this player's graveyard or exile you can play now: Focus shows the piles">
            GY/Exile: {pileUsable} playable
          </span>
        )}
        {pileChoosable > 0 && (
          <span className="zone-flag strip-pile-flag" title="Cards in this player's graveyard or exile you can choose now: Focus shows the piles">
            GY/Exile: {pileChoosable} to choose
          </span>
        )}
        {out && <span className="seat-placement">{out}</span>}
        <span title="Cards in exile">Exile {exile}</span>
        {commanders.map((line) => (
          <span key={line} className="strip-commander">
            {line}
          </span>
        ))}
        {identity && (
          <span className="strip-identity" aria-label={`Deck color identity: ${deckIdentityWords(identity)}`}>
            Colors {identity.length > 0 ? <ManaCostView cost={identity.map((color) => ({ kind: 'colored' as const, color }))} /> : <ManaCostView cost={[{ kind: 'colorless' }]} />}
          </span>
        )}
      </div>
      <CompactContext.Provider value={true}>
        <div ref={rowRef} className="strip-creatures bf-row" role="list" aria-label={`${player.name}'s creatures: ${cardCount(creatures.length)}`} style={{ '--n': Math.max(1, stackedCreatures.length), '--units': units } as CSSProperties}>
          {stackedCreatures.map((entry) => (
            <div role="listitem" className={`bf-slot${entry.stackCount > 1 ? ' is-token-stack' : ''}`} data-stack-count={entry.stackCount > 1 ? entry.stackCount : undefined} key={entry.card.id}>
              <CardSlot id={entry.card.id} size="small" />
              {entry.stackCount > 1 ? (
                <span className="bf-pile-count bf-token-stack-count" aria-label={`${entry.stackCount} identical ${entry.card.name} tokens`}>
                  {`\u00d7${entry.stackCount}`}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </CompactContext.Provider>
    </section>
  );
}
