/**
 * The card tool fails loudly and helpfully: `try` on a name that is not a card or without a readable index, `deck` with cards that are not in the game,
 * card data that cannot be read or fetched, and corpus options that select nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { main, type Io } from '../src/commands';
import { refreshBulk } from '../src/bulk';
import { CardDatabase } from '../src/database';
import { cacheFiles } from '../src/paths';
import { sampleCards } from '../src/coverage/corpus';
import { looksLikeRulesText } from '../src/coverage/cli';
import { clientWith, fakeClock, makeCache, rawCard, tempDir } from './helpers';

function makeIo() {
  const out: string[] = [];
  const err: string[] = [];
  const io: Io = { out: (l) => out.push(l), err: (l) => err.push(l), readStdin: async () => '' };
  return { io, out, err };
}

const suture = (front: string) => rawCard(`${front} // Seed Suture`, { layout: 'prepare', card_faces: [{ name: front, mana_cost: '{1}{G}' }, { name: 'Seed Suture', mana_cost: '{G}' }] });
const mountain = rawCard('Mountain', { type_line: 'Basic Land — Mountain', mana_cost: '', cmc: 0, oracle_text: '({T}: Add {R}.)', colors: [], color_identity: ['R'], legalities: { standard: 'legal', legacy: 'legal' } });

let saved: string | undefined;
let dir: string;
beforeEach(async () => {
  saved = process.env.OPENMTG_CACHE_DIR;
  dir = await tempDir();
  process.env.OPENMTG_CACHE_DIR = dir;
  await makeCache(dir, [
    rawCard('Lightning Bolt', { oracle_text: 'Lightning Bolt deals 3 damage to any target.', legalities: { standard: 'not_legal', legacy: 'legal' } }),
    rawCard('Counterspell', { mana_cost: '{U}{U}', oracle_text: 'Counter target spell.', legalities: { standard: 'legal', legacy: 'legal' } }),
    mountain,
    suture('Vigorbloom Vanguard'),
    suture('Emergency Phytomedic'),
  ]);
});
afterEach(() => {
  if (saved === undefined) delete process.env.OPENMTG_CACHE_DIR;
  else process.env.OPENMTG_CACHE_DIR = saved;
  vi.unstubAllGlobals();
});

describe('try: a name that is not a card is said to be one', { timeout: 120_000 }, () => {
  it('a misspelled name is parsed as a sentence with a note and the suggestions', async () => {
    const { io, out, err } = makeIo();
    expect(await main(['try', 'Lightening Bolt'], io)).toBe(0);
    expect(err.join('\n')).toMatch(/"Lightening Bolt" is not a card name in the index: parsing it as a sentence\. Did you mean: Lightning Bolt/);
    expect(out[0]).toBe('Trial Subject [normal] Instant');
  });

  it('a card name is traced as that card, without a note', async () => {
    const { io, out, err } = makeIo();
    expect(await main(['try', 'lightning bolt'], io)).toBe(0);
    expect(out[0]).toMatch(/^Lightning Bolt /);
    expect(err).toEqual([]);
  });

  it('a face name shared by several cards is refused as ambiguous, as lookup does', async () => {
    const { io, out, err } = makeIo();
    expect(await main(['try', 'Seed Suture'], io)).toBe(1);
    expect(err.join('\n')).toMatch(/Ambiguous face name "Seed Suture".*Emergency Phytomedic \/\/ Seed Suture; Vigorbloom Vanguard \/\/ Seed Suture/);
    expect(out).toEqual([]);
  });

  it('a name of a card that is not in the game is refused', async () => {
    const { io, err } = makeIo();
    expect(await main(['try', 'Who // What // When // Where // Why'], io)).toBe(1);
    expect(err.join('\n')).toMatch(/is not in this game \(joke card\)/);
  });

  it('with no card index a name fails and says why; a sentence is still parsed', async () => {
    process.env.OPENMTG_CACHE_DIR = await tempDir();
    const name = makeIo();
    expect(await main(['try', 'Lightning Bolt'], name.io)).toBe(1);
    expect(name.out).toEqual([]);
    expect(name.err.join('\n')).toMatch(/Cannot tell whether "Lightning Bolt" is a card: No card index in .*npm run cards -- refresh\. Without access to Scryfall, copy the card cache folder/);
    expect(name.err.join('\n')).toContain('--type "Instant"');
    const sentence = makeIo();
    expect(await main(['try', 'Draw a card.'], sentence.io)).toBe(0);
    expect(sentence.out[0]).toBe('Trial Subject [normal] Instant');
    const typed = makeIo();
    expect(await main(['try', 'Lightning Bolt', '--type', 'Instant'], typed.io)).toBe(0);
  });

  it('with a broken card index a name fails and names the file and line', async () => {
    const files = cacheFiles(dir);
    const text = await readFile(files.cards, 'utf8');
    await writeFile(files.cards, text.slice(0, text.indexOf('\n') + 40));
    const { io, out, err } = makeIo();
    expect(await main(['try', 'Lightning Bolt'], io)).toBe(1);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain(`The card index file ${files.cards} is broken at line 2`);
    expect(err.join('\n')).toContain('refresh --reindex');
  });

  it('tells rules text from a card name', () => {
    expect(looksLikeRulesText('Draw a card.')).toBe(true);
    expect(looksLikeRulesText('When ~ enters, draw a card')).toBe(true);
    expect(looksLikeRulesText('Flying\nHaste')).toBe(true);
    expect(looksLikeRulesText('Draw a card')).toBe(true);
    expect(looksLikeRulesText('Enchant creature')).toBe(true);
    expect(looksLikeRulesText('Lightning Bolt')).toBe(false);
    expect(looksLikeRulesText('Jace, the Mind Sculptor')).toBe(false);
    expect(looksLikeRulesText('Lord of the Pit')).toBe(false);
    expect(looksLikeRulesText('Fire // Ice')).toBe(false);
    expect(looksLikeRulesText('Circle of Protection: Red')).toBe(false);
  });
});

describe('deck: cards that are not in the game are reported', () => {
  it('lists them, does not call the list legal and exits 1', async () => {
    const file = path.join(dir, 'deck.txt');
    await writeFile(file, '56 Mountain\n4 Lightning Bolt\n4 Unknown Event\n1 Who // What // When // Where // Why\n');
    const { io, out, err } = makeIo();
    expect(await main(['deck', file, '--no-fetch', '--format', 'legacy'], io)).toBe(1);
    const e = err.join('\n');
    expect(e).toMatch(/Not in this game on line 3: 4 "Unknown Event" \(main; .*\): left out of the deck/);
    expect(e).toMatch(/Not in this game on line 4: 1 "Who \/\/ What \/\/ When \/\/ Where \/\/ Why" \(main; a joke card\)/);
    const verdict = out.find((l) => l.startsWith('Format Legacy:'))!;
    expect(verdict).toMatch(/^Format Legacy: NOT LEGAL as written \(5 card\(s\) of the file are unknown or not in this game\); the format check of the list said: legal; 60 main/);
  });

  it('a list with only real cards is unchanged', async () => {
    const file = path.join(dir, 'deck.txt');
    await writeFile(file, '56 Mountain\n4 Lightning Bolt\n');
    const { io, out, err } = makeIo();
    expect(await main(['deck', file, '--no-fetch', '--format', 'legacy'], io)).toBe(0);
    expect(err).toEqual([]);
    expect(out).toContain('Format Legacy: legal; 60 main, 0 sideboard.');
  });
});

describe('card data that cannot be read or fetched: the file and the way out are named', () => {
  it('refresh without network: the shared refresh keeps the plain reason (the app shows it), the card tool adds the way out', async () => {
    const before = await readFile(cacheFiles(dir).cards, 'utf8');
    const clock = fakeClock(Date.parse('2030-01-01T00:00:00Z'));
    const { client } = clientWith(() => {
      throw new TypeError('fetch failed');
    }, clock);
    await expect(refreshBulk({ client, cacheDir: dir, clock, force: true })).rejects.toThrow(/^fetch failed$/);
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    const { io, err } = makeIo();
    expect(await main(['refresh', '--force'], io)).toBe(1);
    expect(err.join('\n')).toMatch(new RegExp(`Could not refresh the card data from Scryfall: fetch failed\\. The index in .* was left as it was\\. Without access to Scryfall, copy the card cache folder`));
    expect(await readFile(cacheFiles(dir).cards, 'utf8')).toBe(before);
  });

  it('refresh --reindex without the bulk file (a copied index) says so instead of a raw ENOENT', async () => {
    const files = cacheFiles(dir);
    await rm(files.bulkJsonlGz);
    const { io, err } = makeIo();
    expect(await main(['refresh', '--reindex'], io)).toBe(1);
    const e = err.join('\n');
    expect(e).toContain(`Cannot rebuild the index: the bulk file ${files.bulkJsonlGz} is not there`);
    expect(e).toContain('copy the card cache folder');
    expect(e).not.toContain('ENOENT');
  });

  it('a cut-off cards.jsonl is reported with the file and its line; refresh can still replace it', async () => {
    const files = cacheFiles(dir);
    const text = await readFile(files.cards, 'utf8');
    await writeFile(files.cards, text.slice(0, text.indexOf('\n') + 40));
    const { io, err } = makeIo();
    expect(await main(['lookup', '--no-fetch', 'Lightning Bolt'], io)).toBe(1);
    expect(err.join('\n')).toMatch(new RegExp(`The card index file ${files.cards.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')} is broken at line 2 \\(.*\\)\\. Rebuild it with`));
    const logs: string[] = [];
    const db = await CardDatabase.open({ allowEmpty: true, allowBroken: true, log: (m) => logs.push(m) });
    expect(db.indexBroken).toBe(true);
    expect(logs.join('\n')).toMatch(/is broken at line 2.*starting from an empty index/);
    // a plain refresh within 24 h of the download rebuilds the broken index from the bulk file instead of skipping
    const r = makeIo();
    expect(await main(['refresh'], r.io)).toBe(0);
    expect(r.out[0]).toMatch(/^Rebuilt the broken index from /);
    const fresh = await CardDatabase.open();
    expect(fresh.indexBroken).toBe(false);
    expect(fresh.lookup('Lightning Bolt')?.name).toBe('Lightning Bolt');
  });

  it('with no index the card tool says how to get one offline; the shared message (the app shows it) does not', async () => {
    await expect(CardDatabase.open({ cacheDir: await tempDir() })).rejects.toThrow(/npm run cards -- refresh$/);
    process.env.OPENMTG_CACHE_DIR = await tempDir();
    const { io, err } = makeIo();
    expect(await main(['lookup', '--no-fetch', 'Lightning Bolt'], io)).toBe(1);
    expect(err.join('\n')).toMatch(/npm run cards -- refresh\. Without access to Scryfall, copy the card cache folder/);
  });
});

describe('coverage tools: options that select nothing are refused', { timeout: 120_000 }, () => {
  it('an unknown --format is refused with the formats of the card data', async () => {
    const { io, err } = makeIo();
    expect(await main(['coverage', '--format', 'standrad'], io)).toBe(2);
    expect(err.join('\n')).toMatch(/Unknown format "standrad" for --format\. Formats in the card data: legacy, standard/);
    for (const cmd of ['snapshot', 'unmatched', 'smoke']) {
      const x = makeIo();
      expect(await main([cmd, '--format', 'bogus', '--out', path.join(dir, 'x.json')], x.io)).toBe(2);
      expect(x.err.join('\n')).toMatch(/Unknown format "bogus"/);
    }
  });

  it('a known --format still selects its cards', () => {
    const cards = [{ name: 'A', oracle_id: 'a', legalities: { standard: 'legal' } }, { name: 'B', oracle_id: 'b', legalities: { standard: 'not_legal' } }] as never[];
    expect(sampleCards(cards, { format: 'Standard' }).map((c: { name: string }) => c.name)).toEqual(['A']);
    expect(() => sampleCards(cards, { format: 'standrad' })).toThrow(/Unknown format "standrad"/);
    expect(() => sampleCards([{ name: 'A', oracle_id: 'a' }] as never[], { format: 'standard' })).toThrow(/carry no format data/);
  });

  it('a value that is not a whole number, --every 0, and a corpus left empty are refused', async () => {
    for (const args of [
      [['--limit', 'abc'], /--limit takes a whole number of 1 or more, not "abc"/, 2],
      [['--limit', '-5'], /--limit takes a whole number of 1 or more, not "-5"/, 2],
      [['--every', '0'], /--every takes a whole number of 1 or more, not "0"/, 2],
      [['--top', '2x'], /--top takes a whole number of 0 or more, not "2x"/, 2],
      [['--match', 'no card has this'], /No card of the 5 in the local index is left by --match no card has this: nothing to run/, 1],
    ] as const) {
      const { io, err } = makeIo();
      expect(await main(['coverage', ...args[0]], io)).toBe(args[2]);
      expect(err.join('\n')).toMatch(args[1]);
    }
  });

  it('a G10 diff whose run holds none of the baseline cards is not a pass', async () => {
    const base = path.join(dir, 'base.json');
    expect(await main(['snapshot', '--match', 'Lightning', '--out', base], makeIo().io)).toBe(0);
    const same = makeIo();
    expect(await main(['coverage', '--match', 'Lightning', '--diff', base], same.io)).toBe(0);
    const other = makeIo();
    expect(await main(['coverage', '--match', 'Counterspell', '--diff', base], other.io)).toBe(1);
    expect(other.err.join('\n')).toMatch(/Refusing the G10 diff: this run holds none of the baseline's 1 cards/);
  });
});
