/**
 * The name of the deck each player plays, shown under their name plate (PlayerPanel). A local game knows them from New game, where every deck at the
 * table, the computer's too, was chosen in the open; a game without them (online, a replay) shows none.
 */
import { createContext, useContext } from 'react';
import type { PlayerId, Color } from '@openmtg/engine';
import './deckColors.css';

/** Deck names by player. */
export type PlayerDeckNames = Readonly<Partial<Record<PlayerId, string>>>;

export const PlayerDeckNamesContext = createContext<PlayerDeckNames>({});

/** Player ids in New game seat order: the first seat plays as p1, the second as p2, and so on (game/config.ts `buildGameConfig`). */
const SEAT_IDS = ['p1', 'p2', 'p3', 'p4'] as const;

/** The deck names of New game's seats (in seat order) by player id; an empty name is left out. */
export function deckNamesByPlayer(names: readonly string[]): PlayerDeckNames {
  const out: Partial<Record<PlayerId, string>> = {};
  names.forEach((name, i) => {
    const id = SEAT_IDS[i];
    if (id !== undefined && name.trim() !== '') out[id] = name;
  });
  return out;
}

/** The deck `player` plays, when the game knows it. */
export function usePlayerDeckName(player: PlayerId): string | undefined {
  return useContext(PlayerDeckNamesContext)[player];
}

/** What the name plate says about each player's deck besides its name: its colors, and whether New game picked it at random. */
export interface PlayerDeckExtra {
  colors?: readonly Color[];
  random?: boolean;
}
export type PlayerDeckExtras = Readonly<Partial<Record<PlayerId, PlayerDeckExtra>>>;

export const PlayerDeckExtrasContext = createContext<PlayerDeckExtras>({});

/** New game's seats' deck colors and random picks (in seat order) by player id. */
export function deckExtrasByPlayer(colors: readonly (readonly Color[] | null | undefined)[], random: readonly boolean[]): PlayerDeckExtras {
  const out: Partial<Record<PlayerId, PlayerDeckExtra>> = {};
  SEAT_IDS.forEach((id, i) => {
    const c = colors[i];
    const r = random[i] === true;
    if (c || r) out[id] = { ...(c ? { colors: c } : {}), ...(r ? { random: true } : {}) };
  });
  return out;
}

/** The colors and random pick of the deck `player` plays, when the game knows them. */
export function usePlayerDeckExtra(player: PlayerId): PlayerDeckExtra | undefined {
  return useContext(PlayerDeckExtrasContext)[player];
}

const COLOR_WORD: Record<Color, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };

/** A deck's colors as lettered mana circles (the Decks screen's colors), named in words for screen readers; a deck with no colored spells says "Colorless". */
export function DeckColorMarks({ colors, className = '' }: { colors: readonly Color[]; className?: string }) {
  if (colors.length === 0) return <span className={`deck-color-marks deck-color-none ${className}`}>Colorless</span>;
  return (
    <span className={`deck-color-marks ${className}`} role="img" aria-label={`Colors: ${colors.map((c) => COLOR_WORD[c]).join(', ')}`}>
      {colors.map((c) => (
        <span key={c} className={`deck-color-mark deck-color-mark-${c}`} aria-hidden="true">
          {c}
        </span>
      ))}
    </span>
  );
}
