/**
 * What is inside a built-in deck, under its panel on New game: its colors and commander(s) when the deck data has them, a "See the cards" list (read-only,
 * opened by a click) of each section, and "Copy to your decks", which saves it among the player's own decks to change on the Decks screen.
 */
import { useEffect, useState } from 'react';
import type { CardSummary, DeckEntry, DeckList } from '@openmtg/server/api';
import { CardZoom, modelFromSummary, zoomPlacement, type ZoomPlacement } from '../cards';
import type { GameDeck } from './services';

const COLOR_NAMES: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** "WU" as "White and blue", "WUBRG" as "White, blue, black, red and green", "C" as "Colorless"; '' when the letters are unknown. */
export function colorWords(letters: string): string {
  if (letters === 'C') return 'Colorless';
  const names = [...letters].map((l) => COLOR_NAMES[l]).filter((n): n is string => !!n);
  if (names.length === 0) return '';
  const text = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return text[0]!.toUpperCase() + text.slice(1);
}

/** The commander(s) a built-in deck names, or ''. */
export function readyDeckCommanders(d: GameDeck): string {
  if (d.precon) return d.precon.commanders;
  if (d.upgradedPrecon) return d.upgradedPrecon.commander;
  return (d.deck.commander ?? []).map((e) => e.name).join(' and ');
}

const byName = (a: DeckEntry, b: DeckEntry) => a.name.localeCompare(b.name);

export function ReadyDeckCards({
  deck,
  copy,
  loadCards,
}: {
  deck: GameDeck;
  copy?: (deck: GameDeck) => Promise<string>;
  loadCards?: (deck: DeckList) => Promise<ReadonlyMap<string, CardSummary>>;
}) {
  const [copied, setCopied] = useState<{ id: string; text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [cardMap, setCardMap] = useState<ReadonlyMap<string, CardSummary> | null>(null);
  const [hover, setHover] = useState<{ name: string; placement: ZoomPlacement } | null>(null);

  useEffect(() => {
    setOpen(false);
    setHover(null);
    setCardMap(null);
  }, [deck.id]);

  useEffect(() => {
    if (!open || !loadCards || cardMap !== null) return;
    let alive = true;
    loadCards(deck.deck).then(
      (map) => alive && setCardMap(map),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [open, loadCards, deck.deck, cardMap]);

  useEffect(() => {
    if (!hover) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHover(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hover]);

  const colors = deck.precon?.colors ? colorWords(deck.precon.colors) : '';
  const commanders = readyDeckCommanders(deck);
  const sections = (
    [
      ['Commander', deck.deck.commander ?? []],
      ['Main deck', deck.deck.main],
      ['Sideboard', deck.deck.sideboard],
    ] as const
  ).filter(([, cards]) => cards.length > 0);
  const total = sections.reduce((n, [, cards]) => n + cards.reduce((k, e) => k + e.count, 0), 0);
  const note = copied?.id === deck.id ? copied : null;
  const hoveredCard = hover ? cardMap?.get(hover.name) ?? null : null;

  const showHover = (name: string, el: HTMLElement) => {
    if (!loadCards) return;
    const rect = el.getBoundingClientRect();
    const vw = typeof window === 'undefined' ? 0 : window.innerWidth;
    const placement: ZoomPlacement = vw > 0 ? zoomPlacement(rect, vw) : { side: 'right', room: null };
    setHover({ name, placement });
  };

  return (
    <div className="new-game-ready">
      {colors && <span className="new-game-ready-line">Colors: {colors}</span>}
      {commanders && <span className="new-game-ready-line">Commander: {commanders}</span>}
      <details
        key={deck.id}
        className="new-game-ready-cards"
        onToggle={(e) => {
          const isOpen = (e.currentTarget as HTMLDetailsElement).open;
          setOpen(isOpen);
          if (!isOpen) setHover(null);
        }}
      >
        <summary>See the cards ({total})</summary>
        {sections.map(([title, cards]) => (
          <div key={title}>
            <h3>{title}</h3>
            <ul aria-label={title} onMouseLeave={() => setHover(null)}>
              {[...cards].sort(byName).map((e) => (
                <li
                  key={e.name}
                  className={loadCards ? 'new-game-ready-card-item' : undefined}
                  tabIndex={loadCards ? 0 : undefined}
                  onMouseEnter={(ev) => showHover(e.name, ev.currentTarget)}
                  onFocus={(ev) => showHover(e.name, ev.currentTarget)}
                  onBlur={() => setHover((cur) => (cur?.name === e.name ? null : cur))}
                >
                  {e.count} {e.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
      {hoveredCard && hover && <CardZoom card={modelFromSummary(hoveredCard)} placement={hover.placement} />}
      {copy && (
        <button
          type="button"
          className="button-link"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            copy(deck).then(
              (name) => setCopied({ id: deck.id, text: `Saved in your decks as “${name}”. Change it on the Decks screen.` }),
              (e: unknown) => setCopied({ id: deck.id, text: `The copy could not be saved: ${e instanceof Error ? e.message : String(e)}`, error: true }),
            ).finally(() => setBusy(false));
          }}
        >
          Copy to your decks
        </button>
      )}
      {note && (
        <span className={note.error ? 'game-error' : 'new-game-check'} role="status">
          {note.text}
        </span>
      )}
    </div>
  );
}
