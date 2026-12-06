/**
 * Build the compact local index from the Oracle Cards bulk file and persist it as two JSONL
 * files (cards.jsonl, tokens.jsonl) in the cache directory. Streams line by line.
 */
import { createReadStream, createWriteStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import type { OracleCard } from '@openmtg/engine';
import { NameIndex } from './name-index';
import type { IndexedCard } from './legalities';
import { classifyCard, excludedKind, trimCard, type RawCard } from './trim';
import { fileExists, renameRetrying } from './fsutil';
import type { CacheFiles } from './paths';

export type BulkFormat = 'jsonl.gz' | 'json';

/**
 * Version of what an index on disk holds. 1: milestone 2. 2 (WP24): legalities kept, CR 100.7 cards flagged `unsanctioned`, same-name variants renamed.
 * 3: each picture's `artist` kept with its `image_uris` (the artist credit shown with Scryfall images).
 * An index of an older schema is rebuilt from the bulk file on disk (no network) by the next refresh (bulk.ts `indexMatchesOptions`).
 */
export const INDEX_SCHEMA = 4; // 4: Alchemy, joke and special-mode cards are no longer indexed (trim.ts#excludedKind)

export interface IndexStats {
  /** INDEX_SCHEMA of the build (absent: schema 1, before WP24). */
  schema?: number;
  /** Non-empty lines read from the bulk file. */
  lines: number;
  parseErrors: number;
  cards: number;
  tokenVariants: number;
  excludedArtSeries: number;
  excludedFrontCard: number;
  /** Joke cards left out (silver border, acorn stamp, playtest; the field keeps its old name). */
  excludedFunny: number;
  /** Arena / Alchemy cards (set_type "alchemy") left out. */
  excludedAlchemy: number;
  /** Planes, phenomena, schemes and vanguard avatars left out. */
  excludedSpecialMode: number;
  /** Present when the bulk is newer than excluded-ids.json (edh-e-136): the date the lists were made from; the lists need `scripts/gen-excluded-lists.ts`. */
  excludedListsStale?: string;
}

/**
 * Options of the index build: none. Alchemy, joke and special-mode cards are never in the game (trim.ts#excludedKind), so there is no option that keeps
 * silver-border or acorn cards.
 */
export type IndexOptions = Record<string, never>;

/** Yield the lines of a bulk file, decompressing .jsonl.gz on the fly. */
export async function* bulkLines(file: string, format: BulkFormat): AsyncGenerator<string> {
  const source = createReadStream(file);
  let input: NodeJS.ReadableStream = source;
  if (format === 'jsonl.gz') {
    const gunzip = createGunzip();
    source.on('error', (e) => gunzip.destroy(e));
    input = source.pipe(gunzip);
  }
  const rl = createInterface({ input, crlfDelay: Infinity });
  try {
    for await (const line of rl) yield line;
  } finally {
    rl.close();
    source.destroy();
  }
}

/**
 * Parse one line. JSONL: one object per line. Plain JSON array (old download_uri format):
 * one object per line with a trailing comma, plus lines with just "[" and "]".
 */
export function parseBulkLine(line: string, format: BulkFormat): RawCard | null | 'error' {
  let text = line.trim();
  if (!text || text === '[' || text === ']') return null;
  if (format === 'json' && text.endsWith(',')) text = text.slice(0, -1);
  try {
    const v: unknown = JSON.parse(text);
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as RawCard) : 'error';
  } catch {
    return 'error';
  }
}

const byName = (a: OracleCard, b: OracleCard) => (a.name < b.name ? -1 : a.name > b.name ? 1 : (a.oracle_id ?? '') < (b.oracle_id ?? '') ? -1 : 1);

export interface BuiltIndex {
  cards: OracleCard[];
  tokens: OracleCard[];
  stats: IndexStats;
}

/**
 * Stream bulk lines into trimmed cards and tokens (art_series and front_card dropped; Alchemy, joke and special-mode cards dropped too,
 * trim.ts#excludedKind).
 */
export async function buildIndexData(lines: AsyncIterable<string>, format: BulkFormat, _options: IndexOptions = {}): Promise<BuiltIndex> {
  const stats: IndexStats = { schema: INDEX_SCHEMA, lines: 0, parseErrors: 0, cards: 0, tokenVariants: 0, excludedArtSeries: 0, excludedFrontCard: 0, excludedFunny: 0, excludedAlchemy: 0, excludedSpecialMode: 0 };
  const cards: OracleCard[] = [];
  const tokens: OracleCard[] = [];
  for await (const line of lines) {
    const raw = parseBulkLine(line, format);
    if (raw === null) continue;
    stats.lines++;
    if (raw === 'error' || typeof raw.name !== 'string' || typeof raw.layout !== 'string') {
      stats.parseErrors++;
      continue;
    }
    switch (classifyCard(raw)) {
      case 'art_series': stats.excludedArtSeries++; break;
      case 'front_card': stats.excludedFrontCard++; break;
      case 'excluded': {
        const kind = excludedKind(raw);
        if (kind === 'alchemy') stats.excludedAlchemy++;
        else if (kind === 'special_mode') stats.excludedSpecialMode++;
        else stats.excludedFunny++;
        break;
      }
      case 'token': tokens.push(trimCard(raw, 'token')); break;
      case 'card': cards.push(trimCard(raw, 'card')); break;
    }
  }
  cards.sort(byName);
  tokens.sort(byName);
  stats.cards = cards.length;
  stats.tokenVariants = tokens.length;
  return { cards, tokens, stats };
}

async function writeJsonl(file: string, items: OracleCard[]): Promise<void> {
  const tmp = `${file}.${process.pid}.tmp`;
  const out = createWriteStream(tmp, { encoding: 'utf8' });
  for (const item of items) {
    if (!out.write(`${JSON.stringify(item)}\n`)) await once(out, 'drain');
  }
  out.end();
  await once(out, 'finish');
  await renameRetrying(tmp, file); // the local server may be reading the old index (Windows: EPERM until it closes)
}

export async function writeIndexFiles(files: CacheFiles, built: BuiltIndex): Promise<void> {
  await writeJsonl(files.cards, built.cards);
  await writeJsonl(files.tokens, built.tokens);
}

export async function indexFilesExist(files: CacheFiles): Promise<boolean> {
  return (await fileExists(files.cards)) && (await fileExists(files.tokens));
}

async function readJsonl(file: string, onCard: (card: OracleCard) => void): Promise<void> {
  const rl = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity });
  let n = 0;
  for await (const line of rl) {
    n++;
    if (!line.trim()) continue;
    let card: OracleCard;
    try {
      card = JSON.parse(line) as OracleCard;
    } catch (e) {
      rl.close();
      throw new Error(`The card index file ${file} is broken at line ${n} (${e instanceof Error ? e.message : String(e)})`);
    }
    onCard(card);
  }
}

/** Load the persisted index into a NameIndex. */
export async function readIndexFiles(files: CacheFiles): Promise<NameIndex> {
  const index = new NameIndex();
  await readJsonl(files.cards, (c) => index.add(c));
  await readJsonl(files.tokens, (c) => index.addToken(c));
  return index;
}

/** Build a NameIndex from already-trimmed cards (tests, in-memory use). */
export function indexFromCards(cards: Iterable<OracleCard>, tokens: Iterable<OracleCard> = []): NameIndex {
  const index = new NameIndex();
  for (const c of cards) index.add(c);
  for (const t of tokens) index.addToken(t);
  return index;
}
