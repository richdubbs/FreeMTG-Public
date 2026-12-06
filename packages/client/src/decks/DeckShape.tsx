/**
 * A deck's shape in a few lines, for places that show a deck without opening it (New game, the ready-made decks on the Decks screen): lands,
 * creatures and other spells; a small mana curve with the count written over each bar and the cost under it; and the colors' share of the colored
 * mana symbols. Every number is printed, nothing is only in a tooltip. `DeckShapeLoader` looks the cards up first and says so while it does.
 */
import { useEffect, useState } from 'react';
import type { CardSummary, DeckList } from '@openmtg/server/api';
import { ARENA_BUCKETS, COLORS, COLOR_NAME, deckStats, type DeckStats } from './stats';

const BUCKET_NAME: Record<(typeof ARENA_BUCKETS)[number], string> = { '1-': '1 or less', '2': '2', '3': '3', '4': '4', '5': '5', '6+': '6 or more' };
const BUCKET_LABEL: Record<(typeof ARENA_BUCKETS)[number], string> = { '1-': '0-1', '2': '2', '3': '3', '4': '4', '5': '5', '6+': '6+' };

/** "Red 62% · Green 38%" from the colored symbols in the costs; '' without any. */
export function colorSplit(stats: DeckStats): string {
  const total = COLORS.reduce((n, c) => n + stats.pips[c], 0);
  if (!total) return '';
  return COLORS.filter((c) => stats.pips[c] > 0)
    .sort((a, b) => stats.pips[b] - stats.pips[a])
    .map((c) => `${COLOR_NAME[c]} ${Math.round((stats.pips[c] / total) * 100)}%`)
    .join(' · ');
}

export function DeckShape({ stats }: { stats: DeckStats }) {
  const totals = ARENA_BUCKETS.map((_, i) => (stats.curveCreature[i] ?? 0) + (stats.curveOther[i] ?? 0));
  const peak = Math.max(1, ...totals);
  const creatures = stats.curveCreature.reduce((a, b) => a + b, 0);
  const others = stats.curveOther.reduce((a, b) => a + b, 0);
  const split = colorSplit(stats);
  return (
    <div className="deck-shape" aria-label="Deck shape" role="group">
      <span className="deck-shape-line">
        Lands {stats.lands} · Creatures {creatures} · Other spells {others}
      </span>
      <ol className="deck-shape-curve" aria-label={`Mana curve, average cost ${stats.average.toFixed(1)}`}>
        {ARENA_BUCKETS.map((b, i) => (
          <li key={b} aria-label={`Cost ${BUCKET_NAME[b]}: ${totals[i]} cards`}>
            <span className="deck-shape-count" aria-hidden="true">
              {totals[i]}
            </span>
            <span className="deck-shape-bar" aria-hidden="true" style={{ height: `${Math.round((totals[i]! / peak) * 100)}%` }} />
            <span className="deck-shape-cost" aria-hidden="true">
              {BUCKET_LABEL[b]}
            </span>
          </li>
        ))}
      </ol>
      <span className="deck-shape-line deck-shape-small">Cards by mana cost (lands left out) · average {stats.average.toFixed(1)}</span>
      <span className="deck-shape-line">{split ? `Colors: ${split}` : 'Colors: none (colorless)'}</span>
      {stats.notLoaded > 0 && <span className="deck-shape-line deck-shape-small">{stats.notLoaded} cards could not be read and are not counted.</span>}
    </div>
  );
}

/** Looks the deck's cards up with `load`, then shows its shape; "Counting the deck's cards…" meanwhile. */
export function DeckShapeLoader({ deck, load }: { deck: DeckList; load: (deck: DeckList) => Promise<ReadonlyMap<string, CardSummary>> }) {
  const [state, setState] = useState<{ deck: DeckList; stats: DeckStats | null; failed?: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    setState({ deck, stats: null });
    load(deck).then(
      (cards) => alive && setState({ deck, stats: deckStats(deck, cards) }),
      () => alive && setState({ deck, stats: null, failed: true }),
    );
    return () => {
      alive = false;
    };
  }, [deck, load]);
  if (state?.deck === deck && state.stats) return <DeckShape stats={state.stats} />;
  if (state?.deck === deck && state.failed) return <span className="deck-shape-line deck-shape-small">The deck's curve and colors could not be read.</span>;
  return (
    <span className="deck-shape-line deck-shape-small" role="status">
      Counting the deck's cards…
    </span>
  );
}
