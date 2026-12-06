/**
 * Decklist text in and out (docs/design/decks-and-formats.md "Import" / "Export"). Export writes Arena, MTGO or plain text that the existing parser
 * (packages/cards/src/decklist.ts, behind POST /api/decks/resolve) reads back; import turns a resolve answer into a deck. Pure: no I/O.
 */
import type { ResolveResponse } from '@openmtg/server/api';
import { findFormatId, formatOption } from './formats';
import { emptyDeck, mergeEntries, printingLabel, type Deck, type DeckEntry, type DeckSection } from './model';

export type ExportFormat = 'arena' | 'mtgo' | 'plain';

export const EXPORT_FORMATS: readonly { id: ExportFormat; label: string; hint: string }[] = [
  { id: 'arena', label: 'Arena', hint: 'MTG Arena import: About/Name, Commander, Companion, Deck and Sideboard blocks.' },
  { id: 'mtgo', label: 'MTGO', hint: 'MTGO text: main deck, a blank line, then the sideboard. MTGO has no commander block, so the commander and companion go in the sideboard.' },
  { id: 'plain', label: 'Plain text', hint: 'Readable text with a header per section; also keeps the deck name, format, cover card and notes (best for a backup).' },
];

/**
 * One line per entry; with `printings` a chosen printing is written the Arena way, "1 Lightning Bolt (M10) 146", which the parser reads
 * back. MTGO's own text format has no set codes, so the MTGO export leaves them out.
 */
const lines = (entries: readonly DeckEntry[], printings = true) => entries.map((e) => `${e.count} ${e.name}${printings && e.printing ? ` ${printingLabel(e.printing)}` : ''}`);

function block(header: string, entries: readonly DeckEntry[]): string[] {
  return entries.length ? [header, ...lines(entries), ''] : [];
}

/**
 * A card's name the way Arena and MTGO write it. A split card keeps both halves ("Fire // Ice"; MTGO "Fire/Ice"); a two-faced, adventure, flip or
 * other multi-face card is written by its front face ("Delver of Secrets", "Bonecrusher Giant"), which is the only name those clients read. Without
 * the card's layout the full name stays (FreeMTG's own import reads every form).
 */
export function exportName(name: string, format: ExportFormat, layout: string | undefined): string {
  if (format === 'plain' || !layout || !name.includes(' // ')) return name;
  if (layout === 'split') return format === 'mtgo' ? name.split(' // ').join('/') : name;
  return name.split(' // ')[0]!;
}

/** The deck with every card under its exportName. */
function withExportNames(deck: Deck, format: ExportFormat, layouts: ReadonlyMap<string, string> | undefined): Deck {
  if (format === 'plain' || !layouts) return deck;
  const rename = (es: readonly DeckEntry[]) => es.map((e) => ({ ...e, name: exportName(e.name, format, layouts.get(e.name)) }));
  return { ...deck, main: rename(deck.main), sideboard: rename(deck.sideboard), commander: rename(deck.commander), companion: rename(deck.companion) };
}

/**
 * The deck as text in one of the export formats (ends with a newline). `layouts`: each card's layout by name (CardSummary.layout), for the Arena and
 * MTGO names of multi-face cards (exportName).
 */
export function exportDeck(source: Deck, format: ExportFormat, layouts?: ReadonlyMap<string, string>): string {
  const deck = withExportNames(source, format, layouts);

  let out: string[];
  switch (format) {
    case 'arena':
      out = ['About', `Name ${deck.name}`, '', ...block('Commander', deck.commander), ...block('Companion', deck.companion), 'Deck', ...lines(deck.main), ''];
      if (deck.sideboard.length) out.push('Sideboard', ...lines(deck.sideboard), '');
      break;
    case 'mtgo': {
      // The companion is a sideboard card in constructed play (CR 702.139a, 100.4a): copies the sideboard already holds are not written twice.
      const side = [...deck.commander, ...companionBeyondSideboard(deck), ...deck.sideboard];
      const total = (es: readonly DeckEntry[]) => es.reduce((n, e) => n + e.count, 0);
      // The parser reads the part after the blank line as the sideboard when it holds at most 15 cards or the main deck has 40 or more (a
      // blank line that only spaces out a list is not a sideboard); otherwise each sideboard line is marked "SB:".
      if (deck.main.length && side.length && total(side) > 15 && total(deck.main) < 40) {
        out = [...lines(deck.main, false), ...side.map((e) => `SB: ${e.count} ${e.name}`)];
      } else if (deck.main.length) {
        out = [...lines(deck.main, false)];
        if (side.length) out.push('', ...lines(side, false));
      } else {
        // Without main-deck lines the parser cannot tell where the sideboard starts, so mark each line (the parser reads "SB:").
        out = side.map((e) => `SB: ${e.count} ${e.name}`);
      }
      out.push('');
      break;
    }
    case 'plain':
      out = [`// ${deck.name}`, `// Format: ${formatOption(deck.format).name}`, ...headerExtras(deck), '', ...block('Commander', deck.commander), ...block('Companion', deck.companion)];
      out.push(...block('Main', deck.main), ...block('Sideboard', deck.sideboard));
      if (!deck.main.length && !deck.sideboard.length && !deck.commander.length && !deck.companion.length) out.push('Main', '');
      break;
  }
  return out.join('\n').replace(/\n+$/, '\n');
}

/** The companion section's copies that the sideboard does not already hold (an Arena list lists the companion in both). */
function companionBeyondSideboard(deck: Deck): DeckEntry[] {
  const inSideboard = new Map<string, number>();
  for (const e of deck.sideboard) inSideboard.set(e.name, (inSideboard.get(e.name) ?? 0) + e.count);
  const out: DeckEntry[] = [];
  for (const e of deck.companion) {
    const held = inSideboard.get(e.name) ?? 0;
    inSideboard.set(e.name, Math.max(0, held - e.count));
    if (e.count > held) out.push({ ...e, count: e.count - held });
  }
  return out;
}

/** The plain export's cover and notes comments ("// Cover: ...", "// Notes: ..." then one "// " line per further notes line). */
function headerExtras(deck: Deck): string[] {
  const out: string[] = [];
  if (deck.cover) out.push(`// Cover: ${deck.cover}`);
  const notes = deck.notes.replace(/\s+$/, '');
  if (notes) notes.split(/\r\n|\r|\n/).forEach((l, i) => out.push(i === 0 ? `// Notes: ${l}` : l ? `// ${l}` : '//'));
  return out;
}

/** A file name for the downloaded text. */
export function exportFileName(deck: Deck, format: ExportFormat): string {
  const base = deck.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'deck';
  return `${base} (${format === 'plain' ? 'text' : format}).txt`;
}

export interface DeckHeader {
  name?: string;
  format?: string;
  cover?: string;
  notes?: string;
}

/**
 * Deck details written in the text itself: Arena "About / Name ...", or the plain export's leading comments ("// name", "// Format: ...",
 * "// Cover: ...", then "// Notes: ..." and every further comment line as the notes).
 */
const MWS_NAME = /^\s*name\s*:\s*(.*)$/i;
const MWS_OTHER = /^\s*(?:deck file for magic workstation|creator\s*:|comments?\s*:)/i;

export function readDeckHeader(text: string): DeckHeader {
  const all = text.replace(/^﻿/, '').split(/\r\n|\r|\n/).map((l) => l.trimEnd());
  const out: DeckHeader = {};
  const about = all.findIndex((l) => /^about:?$/i.test(l.trim()));
  if (about >= 0) {
    const nameLine = all.slice(about + 1).find((l) => l.trim() !== '');
    const m = nameLine && /^name\s+(.+)$/i.exec(nameLine.trim());
    if (m) out.name = m[1]!.trim();
  }
  let notes: string[] | null = null;
  let mwsNamed = false;
  for (const l of all) {
    // Only the leading comment block; blank lines end the notes but not the block.
    if (l.trim() === '') {
      if (notes) break;
      continue;
    }
    const c = /^\s*(?:\/\/|#) ?(.*)$/.exec(l);
    if (!c) break;
    const body = c[1]!;
    if (notes) {
      notes.push(body);
      continue;
    }
    const field = /^(format|cover|notes):\s?(.*)$/i.exec(body.trim());
    const key = field?.[1]!.toLowerCase();
    if (key === 'format') {
      const id = findFormatId(field![2]!);
      if (id) out.format = id;
    } else if (key === 'cover') {
      if (field![2]!.trim()) out.cover = field![2]!.trim();
    } else if (key === 'notes') notes = [field![2]!];
    else if (MWS_NAME.test(body)) {
      // Magic Workstation's "// NAME : Burn" names the deck; its first line is the file type, its other fields are not names.
      const named = MWS_NAME.exec(body)![1]!.trim();
      if (named) {
        out.name = named;
        mwsNamed = true;
      }
    } else if (!mwsNamed && !out.name && body.trim() && !MWS_OTHER.test(body)) out.name = body.trim();
  }
  if (notes) {
    const text = notes.join('\n').replace(/\s+$/, '');
    if (text) out.notes = text;
  }
  return out;
}

/** The text is just a link (a deck-site URL): resolve answers it with export steps instead of cards. */
export function looksLikeLink(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}

/** Steps shown when a link is pasted but the server did not recognize the site (the recognized ones come from POST /api/decks/resolve). */
export const GENERIC_LINK_STEPS = [
  "Open the deck on its site and use the site's Export option to copy the list as text (MTGO or Arena format).",
  'Paste that text here.',
];

/** Build a deck from a resolve answer: resolved cards only (unknown names are reported to the player, not added). */
export function deckFromResolve(res: ResolveResponse, opts: { name: string; format: string; now: string; id?: string; notes?: string; cover?: string }): Deck {
  const deck = emptyDeck(opts.name, opts.format, opts.now, opts.id);
  const by: Record<DeckSection, DeckEntry[]> = { main: [], sideboard: [], commander: [], companion: [] };
  // A line's "(SET) number" is kept as the chosen printing; one the printings list does not have shows the default picture with a note (PrintingPicker).
  for (const c of res.cards) by[c.section].push({ name: c.name, count: c.count, oracleId: c.oracleId, ...(c.printing ? { printing: c.printing } : {}) });
  return {
    ...deck,
    main: mergeEntries(by.main),
    sideboard: mergeEntries(by.sideboard),
    commander: mergeEntries(by.commander),
    companion: mergeEntries(by.companion),
    ...(opts.notes ? { notes: opts.notes } : {}),
    ...(opts.cover ? { cover: opts.cover } : {}),
  };
}

/**
 * The list text with one line's card name replaced (the player accepted a suggestion for an unknown name). `line` is 1-based, as the resolve answer
 * reports it; the count, section prefix ("SB:") and set code on the line stay. Returns the text unchanged when the line does not hold that name.
 */
export function replaceLineName(text: string, line: number, from: string, to: string): string {
  const lines = text.split(/\r\n|\r|\n/);
  const l = lines[line - 1];
  if (l === undefined) return text;
  const at = l.toLowerCase().indexOf(from.toLowerCase());
  if (at < 0) return text;
  lines[line - 1] = l.slice(0, at) + to + l.slice(at + from.length);
  return lines.join('\n');
}

/** "3 maybeboard cards were left out." / "1 maybeboard card will be left out." (resolve's `ignored`). */
export function ignoredText(n: number, verb: 'were' | 'will be'): string {
  const v = verb === 'were' ? (n === 1 ? 'was' : 'were') : verb;
  return `${n} maybeboard card${n === 1 ? '' : 's'} ${v} left out.`;
}

/** Total cards a resolve answer would add. */
export function resolvedCount(res: ResolveResponse): number {
  return res.cards.reduce((n, c) => n + c.count, 0);
}
