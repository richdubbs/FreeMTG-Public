/**
 * The computer with a mill deck (CR 701.17a, 121.4, 704.5b):
 *  - Mesmeric Orb ("Whenever a permanent becomes untapped, that permanent's controller mills a card") mills every player for their own permanents as
 *    they untap (CR 502.3), the computer as well: it is cast only when the opponent's library runs out first, not when the computer's own library is the
 *    thinner one (two Orbs once milled the computer's own library from 48 to 1 while the human's refilled);
 *  - Archive Trap ("Target opponent mills thirteen cards") is cast at the end of the opponent's turn, not kept for a turn when it would empty the library;
 *  - Ruin Crab (landfall) is cast before the land drop, even with another creature (Hedron Crab) that could attack: after combat the land is down
 *    already and its entering does not trigger the Crab (CR 603.2).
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
/** p2 (Bob) is the computer; each library cut to the size given (the scenario adds 20 cards to each). */
function sc(opts: NonNullable<Opts>, libraries: { p1: number; p2: number }): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  for (const p of ['p1', 'p2'] as const) {
    for (const id of s.zones.library[p]!.slice(libraries[p])) delete s.objects[id];
    s.zones.library[p] = s.zones.library[p]!.slice(0, libraries[p]);
  }
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until turn `last` ends. */
function run(s: S, last = 2): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= last; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const casts = (s: GameState, name: string): boolean => s.log.some((e) => new RegExp(`Bob casts ${name}`).test(e.text));
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('Mesmeric Orb: only when the opponent runs out first', () => {
  it("Bob's library 12, Alice's 20, three lands each: no Orb (it would mill Bob out first)", () => {
    const s = run(sc({ p1: { battlefield: lands(3, 'Forest') }, p2: { battlefield: lands(3, 'Island'), hand: ['Mesmeric Orb'], library: lands(20, 'Island') } }, { p1: 20, p2: 12 }));
    expect(casts(s, 'Mesmeric Orb')).toBe(false);
  }, 60000);
  it("Bob's library 20, Alice's 9, three lands each: the Orb is cast", () => {
    const s = run(sc({ p1: { battlefield: lands(3, 'Forest') }, p2: { battlefield: lands(3, 'Island'), hand: ['Mesmeric Orb'], library: lands(20, 'Island') } }, { p1: 9, p2: 20 }));
    expect(casts(s, 'Mesmeric Orb')).toBe(true);
  }, 60000);
  it("a second Orb with Bob's library 14, Alice's 18: not cast", () => {
    const s = run(sc({ p1: { battlefield: lands(3, 'Forest') }, p2: { battlefield: [...lands(3, 'Island'), 'Mesmeric Orb'], hand: ['Mesmeric Orb'], library: lands(20, 'Island') } }, { p1: 18, p2: 14 }));
    expect(casts(s, 'Mesmeric Orb')).toBe(false);
  }, 60000);
});

describe('the mill spells themselves', () => {
  it("Archive Trap, five lands, Alice's library 30: cast at the end of Alice's turn, at Alice", () => {
    const s = run(sc({ p2: { battlefield: [...lands(3, 'Island'), ...lands(2, 'Swamp')], hand: ['Archive Trap'], library: lands(20, 'Island') } }, { p1: 30, p2: 20 }), 3);
    expect(s.log.some((e) => /Bob casts Archive Trap targeting Alice/.test(e.text))).toBe(true);
  }, 60000);
  it('Ruin Crab before the land drop, with Hedron Crab out: both Crabs trigger on the land', () => {
    const s = run(sc({ p2: { battlefield: ['Hedron Crab', 'Island'], hand: ['Ruin Crab', 'Island', 'Maddening Cacophony'], library: lands(20, 'Island') } }, { p1: 30, p2: 20 }));
    const t = s.log.map((e) => e.text);
    const crab = t.findIndex((l) => /Bob casts Ruin Crab/.test(l));
    const land = t.findIndex((l) => /Bob plays Island/.test(l));
    expect(crab).toBeGreaterThanOrEqual(0);
    expect(crab).toBeLessThan(land);
    expect(t.some((l) => /Ruin Crab triggers/.test(l))).toBe(true);
  }, 60000);
});
