/**
 * Decklist text parser. Accepts plain lists ("4 Lightning Bolt", "4x Lightning Bolt", "Lightning Bolt"),
 * Arena/MTGO exports ("4 Lightning Bolt (M10) 146"), section headers, MTGO-style blank-line
 * sideboards, "SB:" prefixes, comments (// or #), stray whitespace and MTGO .dek files (XML). Pure: no I/O.
 */
export type DeckSection = 'main' | 'sideboard' | 'commander' | 'companion' | 'maybeboard';

export interface DeckLine {
  count: number;
  name: string;
  /** 1-based line number in the input. */
  line: number;
  /** Set code from "(M10)" if present (informational). */
  set?: string;
  collectorNumber?: string;
}

export interface DeckParseError {
  line: number;
  text: string;
  message: string;
}

export interface ParsedDecklist {
  main: DeckLine[];
  sideboard: DeckLine[];
  commander: DeckLine[];
  companion: DeckLine[];
  /** Parsed but not part of the game (maybeboard / considering). */
  maybeboard: DeckLine[];
  errors: DeckParseError[];
}

const MAX_COUNT = 999;

const HEADERS: Record<string, DeckSection | 'about'> = {
  deck: 'main',
  main: 'main',
  mainboard: 'main',
  'main deck': 'main',
  maindeck: 'main',
  sideboard: 'sideboard',
  'side board': 'sideboard',
  side: 'sideboard',
  sb: 'sideboard',
  commander: 'commander',
  commanders: 'commander',
  companion: 'companion',
  maybeboard: 'maybeboard',
  'maybe board': 'maybeboard',
  maybe: 'maybeboard',
  considering: 'maybeboard',
  about: 'about',
};

function headerOf(text: string): DeckSection | 'about' | undefined {
  // "Sideboard:", "Sideboard (15)", "Deck (60)".
  const key = text.replace(/\s*\(\d+\)\s*$/, '').replace(/[:\s]+$/, '').toLowerCase();
  return HEADERS[key];
}

// "4 Lightning Bolt", "4x Lightning Bolt", "4 x Lightning Bolt". A bare number is not an entry.
const COUNT_RE = /^(-?\d+)\s*[xX]?\s+(.+)$/;
// "Lightning Bolt (M10) 146" / "(M10)" / with finish marker "*F*" or "*E*".
const SET_RE = /^(.*?)\s+\(([A-Za-z0-9]{2,6})\)(?:\s+(\S+))?(?:\s+\*[A-Za-z]+\*)?$/;
// "[M10] Lightning Bolt" (Magic Workstation .dec) / "[M10:146] Lightning Bolt" (XMage): the printing written before the name.
const SET_BEFORE_RE = /^\[([A-Za-z0-9]{1,6})(?::([^\]\s]+))?\]\s*(.+)$/;

/**
 * Deck-site markers after the card name: Archidekt categories "[Ramp]" / "[Commander{top}]" and tags "^Have,#37d67a^", TappedOut "*CMDR*", Deckstats
 * "#!Commander" (any " #" comment), a finish marker "*F*" / "*E*" without a set code. They are not part of the name; a commander marker puts the card
 * in the Commander section.
 */
function deckSiteMarkers(text: string): { rest: string; to?: 'commander' | 'sideboard' | 'maybeboard' } {
  let rest = text;
  let to: 'commander' | 'sideboard' | 'maybeboard' | undefined;
  for (;;) {
    const before = rest;
    const tag = /\s+\^[^^]*\^$/.exec(rest);
    if (tag) rest = rest.slice(0, tag.index);
    const comment = /\s+#(.*)$/.exec(rest);
    if (comment) {
      if (/^\s*!?\s*commander\s*$/i.test(comment[1]!)) to = 'commander';
      rest = rest.slice(0, comment.index);
    }
    const category = /\s+\[([^\]]*)\]$/.exec(rest);
    if (category && rest.slice(0, category.index).trim()) {
      // Archidekt: the Maybeboard and Sideboard categories, and any category marked {noDeck}, are not in the deck.
      const cats = category[1]!.split(',').map((c) => c.trim());
      if (cats.some((c) => /^maybeboard\b/i.test(c))) to = 'maybeboard';
      else if (cats.some((c) => /^sideboard\b/i.test(c))) to = 'sideboard';
      else if (cats.some((c) => /\{nodeck\}/i.test(c))) to = 'maybeboard';
      else if (cats.some((c) => /^commander(\{[^}]*\})*$/i.test(c))) to = 'commander';
      rest = rest.slice(0, category.index);
    }
    const star = /\s+\*([A-Za-z]+)\*$/.exec(rest);
    if (star) {
      if (/^cmdr$/i.test(star[1]!)) to = 'commander';
      rest = rest.slice(0, star.index);
    }
    rest = rest.trim();
    if (rest === before) return { rest, ...(to ? { to } : {}) };
  }
}

/** An MTGO .dek file: XML with one `<Cards Quantity="4" Sideboard="false" Name="Lightning Bolt" />` element per card. */
export function isMtgoDek(text: string): boolean {
  return /<Cards\b[^>]*\bName\s*=\s*"/i.test(text);
}

function xmlText(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16));
    if (k.startsWith('#')) return String.fromCodePoint(Number(k.slice(1)));
    return ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' } as Record<string, string>)[k] ?? m;
  });
}

/** The cards of an MTGO .dek file; other elements (NetDeckID, the XML header) are skipped. */
function parseMtgoDek(text: string): ParsedDecklist {
  const out: ParsedDecklist = { main: [], sideboard: [], commander: [], companion: [], maybeboard: [], errors: [] };
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    for (const m of raw.matchAll(/<Cards\b([^>]*)>/gi)) {
      const attr = (k: string) => new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`, 'i').exec(m[1]!)?.[1];
      const name = xmlText(attr('Name') ?? '').replace(/\s+/g, ' ').trim();
      const count = Number(attr('Quantity') ?? '1');
      if (!name) out.errors.push({ line: i + 1, text: raw, message: 'Missing card name' });
      else if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) out.errors.push({ line: i + 1, text: raw, message: `Count must be from 1 to ${MAX_COUNT}` });
      else out[/^true$/i.test(attr('Sideboard') ?? '') ? 'sideboard' : 'main'].push({ count, name, line: i + 1 });
    }
  });
  return out;
}

/**
 * The blank line, in a list with no headers before it, that starts the MTGO-style sideboard: the one before the last group of card lines, when that
 * group is small enough to be a sideboard (15 cards, CR 100.4a) or the cards before it already make a deck (40, CR 100.2a; a Limited sideboard has no
 * size limit, CR 100.4b). Blank lines that only space out a list ("spells", blank, "20 Mountain") keep every card in the main deck. -1 for none.
 */
function blankLineSideboardAt(lines: readonly string[]): number {
  const groups: { blank: number; cards: number }[] = [];
  let blank = -1;
  let open = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.replace(/ /g, ' ').trim();
    if (line === '') {
      if (open) blank = i;
      open = false;
      continue;
    }
    if (line.startsWith('//') || line.startsWith('#')) continue;
    if (headerOf(line)) break;
    if (/^SB:/i.test(line)) continue;
    const c = COUNT_RE.exec(line);
    const n = c ? Math.max(0, Math.min(Number(c[1]), MAX_COUNT)) : 1;
    if (!open) groups.push({ blank: groups.length ? blank : -1, cards: 0 });
    open = true;
    groups[groups.length - 1]!.cards += n;
  }
  if (groups.length < 2) return -1;
  const last = groups[groups.length - 1]!;
  const before = groups.slice(0, -1).reduce((t, g) => t + g.cards, 0);
  return last.cards <= 15 || before >= 40 ? last.blank : -1;
}

/** Most cards a blank-line group may hold and still be read as the sideboard of a list written in several groups (CR 100.4a: up to fifteen). */
const MAX_BLANK_SIDEBOARD = 15;

/** Moves `entries` from the sideboard back to the main deck. */
function moveToMain(out: ParsedDecklist, entries: DeckLine[]): void {
  const moving = new Set(entries);
  out.sideboard = out.sideboard.filter((e) => !moving.has(e));
  out.main.push(...entries);
}

export function parseDecklist(text: string): ParsedDecklist {
  if (isMtgoDek(text)) return parseMtgoDek(text);
  const out: ParsedDecklist = { main: [], sideboard: [], commander: [], companion: [], maybeboard: [], errors: [] };
  let section: DeckSection | 'about' = 'main';
  let blankSwitchUsed = false;
  let sectionHasEntries = false;
  // The cards of the blank-line sideboard group, and whether another blank line has followed it. MTGO puts one blank line before the sideboard; a list
  // with more blank-line groups is a main deck written in groups, whose last group is the sideboard only when it is sideboard-sized.
  let blankGroup: DeckLine[] = [];
  let blankAfterGroup = false;
  let regrouped = false;

  const lines = text.replace(/^﻿/, '').split(/\r\n|\r|\n/);
  // A sideboard header anywhere in the list turns off the blank-line sideboard rule for the whole list.
  const sideboardHeader = lines.some((l) => headerOf(l.replace(/ /g, ' ').trim()) === 'sideboard');
  let sawHeader = false;
  const sideboardBlank = blankLineSideboardAt(lines);
  lines.forEach((rawLine, i) => {
    const lineNo = i + 1;
    let line = rawLine.replace(/ /g, ' ').trim();

    if (line === '') {
      // MTGO format: a blank line after the main deck starts the sideboard (only without explicit headers).
      if (!sawHeader && !sideboardHeader && !blankSwitchUsed && section === 'main' && sectionHasEntries && i === sideboardBlank) {
        section = 'sideboard';
        blankSwitchUsed = true;
        sectionHasEntries = false;
      } else if (blankSwitchUsed && !sawHeader && section === 'sideboard' && sectionHasEntries) blankAfterGroup = true;
      return;
    }
    if (line.startsWith('//') || line.startsWith('#')) return;

    const header = headerOf(line);
    if (header) {
      blankAfterGroup = false;
      section = header;
      sawHeader = true;
      sectionHasEntries = false;
      return;
    }
    if (section === 'about') return; // Arena "About" block: "Name My Deck"

    let target: DeckSection = section;
    const sb = /^SB:\s*(.*)$/i.exec(line);
    if (sb) {
      target = 'sideboard';
      line = (sb[1] ?? '').trim();
    }
    // "Commander: Krenko, Mob Boss", "Companion: 1 Lurrus of the Dream-Den", "Sideboard: 2 Pyroblast": a section name and a card on one line.
    const inline = sb ? null : /^(commander|companion|sideboard)\s*:\s*(\S.*)$/i.exec(line);
    if (inline) {
      target = headerOf(inline[1]!) as DeckSection;
      line = inline[2]!.trim();
    }

    let count = 1;
    let rest = line;
    const c = COUNT_RE.exec(line);
    if (c) {
      count = Number(c[1]);
      rest = (c[2] ?? '').trim();
    } else if (/^\d+$/.test(line)) {
      out.errors.push({ line: lineNo, text: rawLine, message: 'Missing card name after the count' });
      return;
    }
    if (count < 1) {
      out.errors.push({ line: lineNo, text: rawLine, message: `Count must be at least 1 (got ${count})` });
      return;
    }
    if (count > MAX_COUNT) {
      out.errors.push({ line: lineNo, text: rawLine, message: `Count ${count} is unreasonably large (max ${MAX_COUNT})` });
      return;
    }

    const marked = deckSiteMarkers(rest);
    rest = marked.rest;
    if (marked.to) target = marked.to;

    const entry: DeckLine = { count, name: rest, line: lineNo };
    const before = SET_BEFORE_RE.exec(rest);
    const s = before ? null : SET_RE.exec(rest);
    if (before) {
      entry.name = before[3]!.trim();
      entry.set = before[1]!;
      if (before[2]) entry.collectorNumber = before[2];
    } else if (s && s[1]) {
      entry.name = s[1].trim();
      entry.set = s[2]!;
      if (s[3]) entry.collectorNumber = s[3];
    }
    entry.name = entry.name.replace(/\s+/g, ' ');
    if (!entry.name || !/[\p{L}\p{N}]/u.test(entry.name)) {
      out.errors.push({ line: lineNo, text: rawLine, message: 'Missing card name' });
      return;
    }
    if (blankAfterGroup && target === 'sideboard' && section === 'sideboard') {
      moveToMain(out, blankGroup);
      blankGroup = [];
      blankAfterGroup = false;
      regrouped = true;
    }
    out[target].push(entry);
    if (target === section) sectionHasEntries = true;
    if (blankSwitchUsed && !sawHeader && target === 'sideboard' && section === 'sideboard' && !sb) blankGroup.push(entry);
  });
  if (regrouped && totalCount(blankGroup) > MAX_BLANK_SIDEBOARD) moveToMain(out, blankGroup);
  return out;
}

/** Total number of cards in a list of entries. */
export function totalCount(entries: Array<{ count: number }>): number {
  return entries.reduce((n, e) => n + e.count, 0);
}
