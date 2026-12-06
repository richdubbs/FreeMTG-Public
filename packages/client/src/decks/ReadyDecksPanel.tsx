/**
 * The ready-made decks, reachable from the Decks screen: the same picker as New game (Show, Year, Find, Deck), then the chosen deck's format and size,
 * what it plays like, its shape (DeckShape: lands, creatures, curve, colors), its colors and commander, its cards, "Copy to your decks" and "Play it".
 */
import { useEffect, useState } from 'react';
import type { CardSummary, DeckList } from '@openmtg/server/api';
import { DeckChooser } from '../game/DeckOptions';
import { ReadyDeckCards } from '../game/ReadyDeckCards';
import type { GameDeck } from '../game/services';
import { DeckShapeLoader } from './DeckShape';
import { formatOption } from './formats';
import '../game/game.css';

const cardTotal = (entries: readonly { count: number }[] | undefined) => (entries ?? []).reduce((n, e) => n + e.count, 0);

export function ReadyDecksPanel({
  load, cards, copy, onPlay,
}: {
  load: () => Promise<GameDeck[]>;
  cards: (deck: DeckList) => Promise<ReadonlyMap<string, CardSummary>>;
  copy: (deck: GameDeck) => Promise<string>;
  onPlay: (deck: GameDeck) => void;
}) {
  const [decks, setDecks] = useState<GameDeck[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState('');
  useEffect(() => {
    let alive = true;
    load().then(
      (list) => alive && setDecks(list),
      (e: unknown) => alive && (setDecks([]), setError(`The ready-made decks could not be loaded: ${e instanceof Error ? e.message : String(e)}`)),
    );
    return () => {
      alive = false;
    };
  }, [load]);
  const deck = decks?.find((d) => d.id === id) ?? null;
  return (
    <section className="ready-decks" aria-label="Ready-made decks">
      <h2>Ready-made decks</h2>
      <p className="muted">Look inside any ready-made deck, copy it into your decks to change it, or play with it.</p>
      {error && <p role="alert" className="deck-error">{error}</p>}
      {decks === null ? (
        <p role="status">Loading the ready-made decks…</p>
      ) : (
        <div className="ready-decks-picker">
          <DeckChooser decks={decks} value={id} onChange={setId} placeholder={`Choose one of ${decks.length} decks…`} />
        </div>
      )}
      {deck && (
        <div className="ready-decks-deck">
          <strong>{deck.name}</strong>
          <span className="muted">
            {deck.precon ? 'Commander precon' : (deck.format ?? 'casual') === 'casual' ? 'Practice deck' : formatOption(deck.format ?? 'casual').name} ·{' '}
            {cardTotal(deck.deck.main) + cardTotal(deck.deck.commander)} cards
            {cardTotal(deck.deck.sideboard) ? ` · ${cardTotal(deck.deck.sideboard)} extra` : ''}
          </span>
          {deck.about && <span>{deck.about}</span>}
          <DeckShapeLoader deck={deck.deck} load={cards} />
          <ReadyDeckCards deck={deck} copy={copy} loadCards={cards} />
          <button type="button" className="button-primary ready-decks-play" onClick={() => onPlay(deck)}>
            Play it
          </button>
        </div>
      )}
    </section>
  );
}
