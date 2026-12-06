/**
 * The computer's free and picked cards from the library (CR 608.2d, 608.2g):
 *  - Collected Company ("choose 0 to 2 to put onto the battlefield (the rest go on the bottom ...)") puts its creatures in; the words about where the rest
 *    go made the choice look harmful, so it chose none;
 *  - Impulse ("put one of them into your hand (the rest go on the bottom ...)") keeps its best card, not its worst;
 *  - a free Giant Growth from cascade (CR 702.85a) with only an opposing creature to target is not cast; with its own creature it is;
 *  - ripple (CR 702.60a): the free Surging Flames go to the opponent's face when the first one already kills the only creature;
 *  - cascade into Counterspell with only its own spell on the stack is declined, and the log says so.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const zone = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;

const BLOODBRAID = (library: string, mine: string[], p1: string[] = []): NonNullable<Opts> => ({
  p1: { battlefield: p1 },
  p2: { hand: ['Bloodbraid Elf'], library: ['Island', library, 'Island', 'Island'], battlefield: [...lands(2), ...lands(2, 'Forest'), ...mine] },
});
const at = (s: GameState, re: RegExp): number => logs(s).findIndex((t) => re.test(t));

describe('fix-ai-8-69 cascade, discover, ripple and library picks', () => {
  it('Collected Company puts both small creatures onto the battlefield', () => {
    const s = run(sc({ p2: { hand: ['Collected Company'], library: ['Island', 'Llanowar Elves', 'Hill Giant', 'Grizzly Bears', 'Forest', 'Island', 'Island', 'Island'], battlefield: [...lands(2), 'Forest', 'Forest'] } }), 2);
    expect(has(s, /Bob casts Collected Company/)).toBe(true);
    expect(zone(s, 'Grizzly Bears', 'p2')).toBe('battlefield');
    expect(zone(s, 'Llanowar Elves', 'p2')).toBe('battlefield');
  });
  it('Impulse keeps the Lightning Bolt over the lands, and uses it', () => {
    const s = run(sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Impulse'], library: ['Island', 'Island', 'Plains', 'Lightning Bolt', 'Forest', 'Island', 'Island'], battlefield: [...lands(2), 'Island', 'Island'] } }), 2);
    expect(has(s, /Bob casts Impulse/)).toBe(true);
    expect(has(s, /Bob casts Lightning Bolt targeting Hill Giant/)).toBe(true);
  });
  it('cascade into Giant Growth with only an opposing creature: not cast', () => {
    const s = run(sc(BLOODBRAID('Giant Growth', [], ['Hill Giant'])), 2);
    expect(has(s, /stopping at Giant Growth/)).toBe(true);
    expect(has(s, /casts Giant Growth/)).toBe(false);
    expect(has(s, /Bob chooses not to cast Giant Growth\./)).toBe(true);
  });
  it('cascade into Giant Growth with its own creature: cast on it', () => {
    const s = run(sc(BLOODBRAID('Giant Growth', ['Grizzly Bears'], ['Hill Giant'])), 2);
    expect(has(s, /Bob casts Giant Growth from exile without paying its mana cost .*targeting Grizzly Bears/)).toBe(true);
  });
  it('ripple: the free Surging Flames go to the opponent once the first one kills the Grizzly Bears', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Surging Flame'], library: ['Island', 'Surging Flame', 'Island', 'Surging Flame', 'Island'], battlefield: lands(2) } }), 2);
    expect(has(s, /Bob casts Surging Flame targeting Grizzly Bears/)).toBe(true);
    expect(logs(s).filter((t) => /Bob casts Surging Flame from their library without paying its mana cost .*targeting Alice/.test(t))).toHaveLength(2);
    expect(zone(s, 'Grizzly Bears', 'p1')).toBe('graveyard');
  });
  it('cascade into Counterspell with only its own Bloodbraid Elf to counter: declined, and the log says so before the cards go to the bottom', () => {
    const s = run(sc(BLOODBRAID('Counterspell', [])), 2);
    expect(has(s, /casts Counterspell/)).toBe(false);
    expect(zone(s, 'Bloodbraid Elf', 'p2')).toBe('battlefield');
    const no = at(s, /^Bob chooses not to cast Counterspell\.$/);
    expect(no).toBeGreaterThan(at(s, /stopping at Counterspell/));
    expect(no).toBeLessThan(at(s, /put on the bottom of the library in a random order/));
  });
});
