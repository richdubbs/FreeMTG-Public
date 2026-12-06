/**
 * The formats a deck can be built for (docs/design/decks-and-formats.md "Format validation"). The client only needs ids, names and which formats use a
 * commander; the rules themselves live in the cards package and are reached through POST /api/decks/validate.
 *
 * The ids match FORMATS in packages/cards/src/formats/formats.ts (Scryfall legality keys, plus "casual" for no restrictions;
 * the cards package also accepts "freeform" as an alias of casual). If its ids change, update this table; nothing else in the client depends on them.
 */
export interface FormatOption {
  id: string;
  name: string;
  /** The deck has a commander slot (CR 903.3). */
  commander: boolean;
  /** Legality key for search ("legal in <format>"), absent for casual. */
  legalityKey?: string;
}

export const FORMAT_OPTIONS: readonly FormatOption[] = [
  { id: 'casual', name: 'Casual (no restrictions)', commander: false },
  { id: 'standard', name: 'Standard', commander: false, legalityKey: 'standard' },
  { id: 'pioneer', name: 'Pioneer', commander: false, legalityKey: 'pioneer' },
  { id: 'modern', name: 'Modern', commander: false, legalityKey: 'modern' },
  { id: 'legacy', name: 'Legacy', commander: false, legalityKey: 'legacy' },
  { id: 'vintage', name: 'Vintage', commander: false, legalityKey: 'vintage' },
  { id: 'pauper', name: 'Pauper', commander: false, legalityKey: 'pauper' },
  { id: 'commander', name: 'Commander', commander: true, legalityKey: 'commander' },
  { id: 'duel', name: 'Duel Commander', commander: true, legalityKey: 'duel' },
  { id: 'brawl', name: 'Brawl', commander: true, legalityKey: 'brawl' },
  { id: 'standardbrawl', name: 'Standard Brawl', commander: true, legalityKey: 'standardbrawl' },
  { id: 'historic', name: 'Historic', commander: false, legalityKey: 'historic' },
  { id: 'timeless', name: 'Timeless', commander: false, legalityKey: 'timeless' },
];

export const DEFAULT_FORMAT = 'casual';

/** The option for an id; unknown ids (from an older or newer version) fall back to a plain entry rather than being lost. */
export function formatOption(id: string): FormatOption {
  return FORMAT_OPTIONS.find((f) => f.id === id) ?? { id, name: id, commander: false };
}

/** Recognize a format name written in an exported deck ("// Format: Modern"). */
export function findFormatId(text: string): string | undefined {
  const t = text.trim().toLowerCase();
  const alias: Record<string, string> = { edh: 'commander', freeform: 'casual', 'duel commander': 'duel', 'standard brawl': 'standardbrawl' };
  if (alias[t]) return alias[t];
  return FORMAT_OPTIONS.find((f) => f.id === t || f.name.toLowerCase() === t)?.id;
}

/**
 * The rule cites shown after a deck problem: rule numbers such as "CR 100.2a". A cite of the card database's legality list ("Scryfall legalities
 * (modern: not_legal)") is left out: the sentence before it already says the card is banned, not legal or restricted. So is a cite of a card's own text
 * ("Seven Dwarves's Oracle text"): the sentence already says "its own deck limit".
 */
export function shownRules(_rules: readonly string[]): string[] {
  return [];
}
