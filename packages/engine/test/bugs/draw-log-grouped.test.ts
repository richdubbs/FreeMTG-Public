/**
 * CR 121.1, 121.2, 400.2: the cards one draw instruction draws for a player are logged as one line, "Alice draws seven cards." for everyone and "Alice draws A, B,
 * C." for the drawer only, rather than one line per card. A wheel (Wheel of Fortune, Windfall, Timetwister) writes one draw line and one discard line per player;
 * a single draw (Preordain-style) keeps its "draws a card." line, and a draw replacement that turns one draw into two (Alhammarret's Archive) still groups.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, LogEntry, OracleCard, PlayerId } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario, zoneNames } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const WHEEL = card('Wheel of Fortune', 'Sorcery', 'Each player discards their hand, then draws seven cards.');
const WINDFALL = card('Windfall', 'Sorcery', 'Each player discards their hand, then draws cards equal to the greatest number of cards a player discarded this way.');
const TWISTER = card('Timetwister', 'Sorcery', "Each player shuffles their hand and graveyard into their library, then draws seven cards. (Then put Timetwister into its owner's graveyard.)");
const BRAINSTORM = card('Brainstorm', 'Instant', 'Draw three cards, then put two cards from your hand on top of your library in any order.');
const WHISPER = card("Night's Whisper", 'Sorcery', 'You draw two cards and lose 2 life.');
const SIP = card('Test Sip', 'Sorcery', 'Draw a card.');
const ARCHIVE = card("Alhammarret's Archive", 'Legendary Artifact', 'If you would gain life, you gain twice that much life instead.\nIf you would draw a card except the first one you draw in each of your draw steps, draw two cards instead.');
const ROCK = card('Test Rock', 'Artifact', '');
const GEM = card('Test Gem', 'Artifact', '');
const DEFS = [WHEEL, WINDFALL, TWISTER, BRAINSTORM, WHISPER, SIP, ARCHIVE, ROCK, GEM];

/** p1 casts `spell`; it resolves (any library-top choice is answered with the first options). The new log lines as each player sees them. */
function castAndRead(spell: string, extra: { p1Battlefield?: string[] } = {}): { s: GameState; seen: { p1: LogEntry[]; p2: LogEntry[] } } {
  let s: GameState = scenario([], {
    p1: { hand: [spell, 'Test Rock', 'Test Gem'], ...(extra.p1Battlefield ? { battlefield: extra.p1Battlefield } : {}) },
    p2: { hand: ['Test Gem', 'Test Gem', 'Test Rock'] },
    defs: DEFS,
  });
  const at = s.log.length;
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 10 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const p = s.pending as unknown as { kind: string; options?: string[]; items?: { id: string }[]; min?: number; player: PlayerId } | null;
    if (p?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, p.min ?? 2) });
    else if (p?.kind === 'order') s = answer(s, { kind: 'order', ids: (p.items ?? []).map((x) => x.id) });
    else s = pass(s);
  }
  expect(s.zones.stack).toEqual([]);
  return { s, seen: { p1: viewFor(s, 'p1').log.slice(at), p2: viewFor(s, 'p2').log.slice(at) } };
}
const drawLines = (lines: LogEntry[], who: string): string[] => lines.map((l) => l.text).filter((t) => t.startsWith(`${who} draws `));

describe('a draw of several cards by one instruction is logged as one line (CR 121.2, 400.2)', () => {
  it('Wheel of Fortune: one discard line and one "draws seven cards" line per player; each player reads only their own card names', () => {
    const { s, seen } = castAndRead('Wheel of Fortune');
    expect(drawLines(seen.p2, 'Alice')).toEqual(['Alice draws seven cards.']);
    expect(drawLines(seen.p1, 'Bob')).toEqual(['Bob draws seven cards.']);
    expect(drawLines(seen.p1, 'Alice')).toEqual([`Alice draws ${zoneNames(s, 'hand', 'p1').join(', ')}.`]);
    expect(drawLines(seen.p2, 'Bob')).toEqual([`Bob draws ${zoneNames(s, 'hand', 'p2').join(', ')}.`]);
    for (const v of ['p1', 'p2'] as const) {
      expect(seen[v].filter((l) => /^Alice discards /.test(l.text))).toHaveLength(1);
      expect(seen[v].filter((l) => /^Bob discards /.test(l.text))).toHaveLength(1);
    }
    // the raw state keeps the names only in the drawer's private text
    const raw = s.log.filter((l) => l.turn === 1 && / draws /.test(l.text));
    expect(raw.map((l) => [l.text, l.privateText?.players])).toEqual([['Alice draws seven cards.', ['p1']], ['Bob draws seven cards.', ['p2']]]);
    // the log numbers stay in order with no gap
    const seqs = s.log.map((l) => l.seq);
    expect(seqs).toEqual(seqs.map((_, i) => seqs[0]! + i));
    expect(s.counters.log).toBe(seqs.at(-1)! + 1);
  });
  it('Windfall: the count read from the discards (three) is the grouped line', () => {
    const { seen } = castAndRead('Windfall');
    expect(drawLines(seen.p2, 'Alice')).toEqual(['Alice draws three cards.']);
    expect(drawLines(seen.p1, 'Bob')).toEqual(['Bob draws three cards.']);
  });
  it('Timetwister: one "draws seven cards" line per player', () => {
    const { seen } = castAndRead('Timetwister');
    expect(drawLines(seen.p2, 'Alice')).toEqual(['Alice draws seven cards.']);
    expect(drawLines(seen.p1, 'Bob')).toEqual(['Bob draws seven cards.']);
  });
  it("Brainstorm and Night's Whisper: one line each, named to the drawer", () => {
    const b = castAndRead('Brainstorm');
    expect(drawLines(b.seen.p2, 'Alice')).toEqual(['Alice draws three cards.']);
    expect(drawLines(b.seen.p1, 'Alice')).toHaveLength(1);
    expect(drawLines(b.seen.p1, 'Alice')[0]).toMatch(/^Alice draws [^,]+, [^,]+, [^,]+\.$/);
    const w = castAndRead("Night's Whisper");
    expect(drawLines(w.seen.p2, 'Alice')).toEqual(['Alice draws two cards.']);
  });
  it('a single draw keeps its "draws a card." line', () => {
    const { s, seen } = castAndRead('Test Sip');
    // the resolution's one line opens with what resolved
    expect(drawLines(seen.p2, 'Test Sip resolves: Alice')).toEqual(['Test Sip resolves: Alice draws a card.']);
    expect(drawLines(seen.p1, 'Test Sip resolves: Alice')).toEqual([`Test Sip resolves: Alice draws ${zoneNames(s, 'hand', 'p1').at(-1)}.`]);
  });
  it("Alhammarret's Archive: one draw replaced by two draws is one line of two cards", () => {
    const { seen } = castAndRead('Test Sip', { p1Battlefield: ["Alhammarret's Archive"] });
    expect(drawLines(seen.p2, 'Alice')).toEqual(['Alice draws two cards.']);
  });
});
