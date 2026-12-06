/**
 * The decks of a deck picker (New game, Host, Join, the DigiDice server) as option groups: the player's saved decks, the built-in decks, Nauctis: The Sunken
 * Realm (Standard and Commander), Strong Bracket 3 upgraded Commander precons by year, and the printed Commander precons by year, newest first. Given the
 * game's format, a deck that format cannot play is greyed out and says why: in a Commander format, a deck without a commander; in any other format, a
 * Commander deck (CR 903.3).
 *
 * Every deck picker also has a dropdown for each category (`DeckChooser`): "All decks", "Your decks", "Built-in decks", "Nauctis: The Sunken Realm",
 * "Upgraded Commander precons" or "Commander precons"; with precons or upgraded precons, a second dropdown for the year. The deck list then holds only those
 * decks (and the chosen one, so it stays shown).
 *
 * A "Find" box next to them keeps only the decks whose name, commander, set, year or (for a printed precon) colors hold every word typed.
 */
import { useState } from 'react';
import { commanderCount, commanderVariantOf } from './config';
import type { GameDeck } from './services';
import './game.css';

/** The text of a deck's option: a precon or upgraded precon also names its commander(s). */
export function deckOptionLabel(d: GameDeck): string {
  if (d.upgradedPrecon) return `${d.name} · ${d.upgradedPrecon.commander} (${d.upgradedPrecon.role})`;
  if (d.precon) return `${d.name} · ${d.precon.commanders}`;
  return d.name;
}

/**
 * Why the format cannot play the deck, as a short note for its option, or null: in a Commander format, a deck with no commander; in any other format, a
 * deck with one (CR 903.3: only a Commander game has a command zone for it; `unplayableReason` refuses it too).
 */
export function deckOptionNote(d: GameDeck, format: string | undefined): string | null {
  if (format === undefined) return null;
  const commander = commanderVariantOf(format) !== null;
  const commanders = commanderCount(d.deck);
  if (commander && commanders === 0) return 'not a Commander deck';
  if (!commander && commanders > 0) return 'a Commander deck';
  return null;
}

const COLOR_WORDS: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', C: 'colorless' };

/** The text a deck picker's Find box searches, in lower case: the deck's name, its commander(s), its set and year, and a precon's colors. */
export function deckSearchText(d: GameDeck): string {
  const colors = d.precon?.colors ? [...d.precon.colors].map((c) => COLOR_WORDS[c] ?? '').join(' ') : '';
  const set = d.precon?.set ?? d.upgradedPrecon?.set ?? '';
  const box = d.upgradedPrecon?.box ?? '';
  const commanders = (d.deck.commander ?? []).map((e) => e.name).join(' ');
  return [deckOptionLabel(d), commanders, set, box, colors, d.format ?? ''].join(' ').toLowerCase();
}

/** The categories of the deck pickers' first dropdown. */
export type DeckCategory = 'all' | 'yours' | 'builtIn' | 'nauctis' | 'upgraded' | 'precons';

const yearOf = (d: GameDeck): string => d.precon?.released.slice(0, 4) ?? '';
const upgradedYearOf = (d: GameDeck): string => d.upgradedPrecon?.year ?? '';

function inCategory(d: GameDeck, category: DeckCategory): boolean {
  if (category === 'yours') return !d.builtIn;
  if (category === 'builtIn') return !!d.builtIn && !d.precon && !d.nauctis && !d.upgradedPrecon;
  if (category === 'nauctis') return !!d.nauctis;
  if (category === 'upgraded') return !!d.upgradedPrecon;
  if (category === 'precons') return !!d.precon;
  return true;
}

/** The years of the precons, newest first, with how many decks each has. */
export function preconYears(decks: readonly GameDeck[]): { year: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of decks) if (d.precon) counts.set(yearOf(d), (counts.get(yearOf(d)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[0].localeCompare(a[0])).map(([year, count]) => ({ year, count }));
}

/** The years of the upgraded Commander precons, newest first, with how many decks each has. */
export function upgradedPreconYears(decks: readonly GameDeck[]): { year: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of decks) if (d.upgradedPrecon) counts.set(upgradedYearOf(d), (counts.get(upgradedYearOf(d)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[0].localeCompare(a[0])).map(([year, count]) => ({ year, count }));
}

export function DeckOptions({ decks, format }: { decks: readonly GameDeck[]; format?: string }) {
  const nauStd = decks.filter((d) => d.nauctis === 'standard');
  const nauCmd = decks.filter((d) => d.nauctis === 'commander');
  const groups = [
    { label: 'Your decks', decks: decks.filter((d) => inCategory(d, 'yours')) },
    { label: 'Built-in decks', decks: decks.filter((d) => inCategory(d, 'builtIn')) },
    { label: `Nauctis — Standard (${nauStd.length})`, decks: nauStd },
    { label: `Nauctis — Commander (${nauCmd.length})`, decks: nauCmd },
    ...upgradedPreconYears(decks).map(({ year, count }) => ({
      label: `Upgraded Commander precons ${year} (${count})`,
      decks: decks.filter((d) => d.upgradedPrecon && upgradedYearOf(d) === year),
    })),
    ...preconYears(decks).map(({ year, count }) => ({
      label: `Commander precons ${year} (${count})`,
      decks: decks.filter((d) => d.precon && yearOf(d) === year),
    })),
  ].filter((g) => g.decks.length > 0);
  return (
    <>
      {groups.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.decks.map((d) => {
            const note = deckOptionNote(d, format);
            return (
              <option key={d.id} value={d.id} disabled={note !== null}>
                {deckOptionLabel(d)}
                {note !== null ? ` (${note})` : ''}
              </option>
            );
          })}
        </optgroup>
      ))}
    </>
  );
}

/**
 * A deck picker with its category dropdowns: "Show" (all decks or one category) and, for the precons or upgraded precons, "Year"; then the "Deck" dropdown
 * itself. The category dropdowns are left out when there is only one category to show.
 */
export function DeckChooser({
  decks, value, onChange, format, placeholder = 'Choose a deck…', disabled = false, randomChoices = [],
}: {
  decks: readonly GameDeck[];
  value: string;
  onChange: (id: string) => void;
  format?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Choices listed first, above the decks (New game's "Random deck"). */
  randomChoices?: readonly { value: string; label: string }[];
}) {
  const [category, setCategory] = useState<DeckCategory>('all');
  const [year, setYear] = useState('all');
  const [find, setFind] = useState('');
  const categories = (
    [
      { id: 'yours', label: 'Your decks' },
      { id: 'builtIn', label: 'Built-in decks' },
      { id: 'nauctis', label: 'Nauctis: The Sunken Realm' },
      { id: 'upgraded', label: 'Upgraded Commander precons' },
      { id: 'precons', label: 'Commander precons' },
    ] as const
  )
    .map((c) => ({ ...c, count: decks.filter((d) => inCategory(d, c.id)).length }))
    .filter((c) => c.count > 0);
  const years = category === 'precons' ? preconYears(decks) : category === 'upgraded' ? upgradedPreconYears(decks) : [];
  const matchesYear = (d: GameDeck) =>
    year === 'all' ||
    (category === 'precons' ? yearOf(d) === year : category === 'upgraded' ? upgradedYearOf(d) === year : true);
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesFind = (d: GameDeck) => words.length === 0 || words.every((w) => deckSearchText(d).includes(w));
  const shown = decks.filter((d) => d.id === value || (inCategory(d, category) && matchesYear(d) && matchesFind(d)));
  const found = words.length > 0 ? shown.filter((d) => d.id !== value).length : null;
  return (
    <>
      {categories.length > 1 && (
        <div className="deck-chooser-filter" role="group" aria-label="Deck categories">
          <label>
            Show
            <select
              value={category}
              disabled={disabled}
              onChange={(e) => {
                setCategory(e.target.value as DeckCategory);
                setYear('all');
              }}
            >
              <option value="all">All decks ({decks.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </label>
          {years.length > 0 && (
            <label>
              Year
              <select value={year} disabled={disabled} onChange={(e) => setYear(e.target.value)}>
                <option value="all">All years</option>
                {years.map((y) => (
                  <option key={y.year} value={y.year}>
                    {y.year} ({y.count})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Find
            <input type="search" value={find} disabled={disabled} placeholder="Name, set or color" onChange={(e) => setFind(e.target.value)} />
          </label>
        </div>
      )}
      {found === 0 && <p className="deck-chooser-none new-game-check">No deck matches “{find.trim()}”.</p>}
      <label>
        Deck
        <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          <option value="">{placeholder}</option>
          {randomChoices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
          <DeckOptions decks={shown} {...(format !== undefined ? { format } : {})} />
        </select>
      </label>
    </>
  );
}
