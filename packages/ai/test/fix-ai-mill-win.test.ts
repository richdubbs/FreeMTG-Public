/**
 * The computer and winning by emptying a library (CR 121.4, 704.5b: a player who must draw from an empty library loses the next time state-based actions
 * are checked):
 *  - an effect that mills the opponent's whole library, or exiles it, is a win: Jace Beleren's -10, Jace, the Mind Sculptor's -12 at an empty hand, Jace, the
 *    Perfected Mind's -X, Glimpse the Unthinkable, Brain Freeze with storm, Maddening Cacophony (the opponent's library size is public, CR 400.2);
 *  - "target player draws N cards" at an opponent who has fewer cards than that wins at once (Jace, Memory Adept's -7);
 *  - the computer never mills itself out ("Mill three cards" with three cards left).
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>, libraries: { p1?: number; p2?: number } = {}): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  // the scenario adds 20 cards to every library: cut each to the size the case asks for
  for (const p of ['p1', 'p2'] as const) {
    const n = libraries[p];
    if (n === undefined) continue;
    for (const id of s.zones.library[p]!.slice(n)) delete s.objects[id];
    s.zones.library[p] = s.zones.library[p]!.slice(0, n);
  }
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends or the game is over. */
function run(s: S, turn: number, before?: (s: S) => void): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    if (before && s.turn.number === 2) before(s);
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const walker = (name: string, loyalty: number): { name: string; counters: Record<string, number> } => ({ name, counters: { loyalty } });
const winner = (s: GameState): string | undefined => (s.result as { winner?: string } | undefined)?.winner ?? (s.result as { winners?: string[] } | undefined)?.winners?.[0];
/** Alice's library of `alice` cards (she draws one on turn 3), Bob's of 20 Islands. */
const libs = (o: NonNullable<Opts>, alice: number): S => sc({ ...o, p2: { library: lands(20), ...o.p2 } }, { p1: alice, p2: 20 });

describe('milling the opponent out is a win', () => {
  it("Jace Beleren at 10, Alice's library 15: the -10 (mill twenty), and Alice loses at her next draw", () => {
    const s = run((libs({ p2: { battlefield: [walker('Jace Beleren', 10), ...lands(3)] } }, 15)), 3);
    expect(logs(s).some((l) => /activates Jace Beleren targeting Alice: -10/.test(l))).toBe(true);
    expect(winner(s)).toBe('p2');
  }, 60000);
  it("Jace, the Mind Sculptor at 12, Alice's library 15 and an empty hand: the -12, and Alice loses", () => {
    const s = run((libs({ p2: { battlefield: [walker('Jace, the Mind Sculptor', 12), ...lands(3)] } }, 15)), 3);
    expect(logs(s).some((l) => /activates Jace, the Mind Sculptor targeting Alice: -12/.test(l))).toBe(true);
    expect(winner(s)).toBe('p2');
  }, 60000);
  it("Jace, the Mind Sculptor at 12, Alice holds three cards: no -12 (her hand becomes her library)", () => {
    const s = run((libs({ p1: { hand: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: [walker('Jace, the Mind Sculptor', 12), ...lands(3)] } }, 15)), 2);
    expect(logs(s).some((l) => /: -12/.test(l))).toBe(false);
  }, 60000);
  it("Jace, the Perfected Mind at 6, Alice's library 12: the -X with X = 4 (mill twelve)", () => {
    const s = run((libs({ p2: { battlefield: [walker('Jace, the Perfected Mind', 6), ...lands(3)] } }, 12)), 3);
    expect(logs(s).some((l) => /activates Jace, the Perfected Mind targeting Alice: -X/.test(l))).toBe(true);
    expect(winner(s)).toBe('p2');
  }, 60000);
  it("Glimpse the Unthinkable at Alice's library of 9, not Duress at her Lightning Bolt (two lands: one or the other)", () => {
    const s = run((libs({ p1: { hand: ['Lightning Bolt'] }, p2: { hand: ['Glimpse the Unthinkable', 'Duress'], battlefield: ['Swamp'] } }, 9)), 3);
    expect(logs(s).some((l) => /casts Glimpse the Unthinkable targeting Alice/.test(l))).toBe(true);
    expect(logs(s).some((l) => /casts Duress/.test(l))).toBe(false);
    expect(winner(s)).toBe('p2');
  }, 60000);
  it('Brain Freeze with two spells cast before it this turn (storm 2: nine cards) at a library of 9', () => {
    const s = run((libs({ p2: { hand: ['Brain Freeze'], battlefield: lands(2) } }, 9)), 3, (x) => { if (x.turn.step === 'main1') x.players[1]!.turnStats.spellsCast = Math.max(2, x.players[1]!.turnStats.spellsCast); });
    expect(logs(s).some((l) => /casts Brain Freeze targeting Alice/.test(l))).toBe(true);
    expect(winner(s)).toBe('p2');
  }, 60000);
  it("Maddening Cacophony with six lands (kicked: half the library, rounded up) at Alice's library of 1", () => {
    const s = run((libs({ p2: { hand: ['Maddening Cacophony', 'Coral Merfolk'], battlefield: lands(5) } }, 1)), 3);
    expect(logs(s).some((l) => /casts Maddening Cacophony/.test(l))).toBe(true);
    expect(winner(s)).toBe('p2');
  }, 60000);
  it("Maddening Cacophony (unkicked: eight cards) at Alice's library of 8, not Coral Merfolk (two lands: one or the other)", () => {
    const s = run((libs({ p2: { hand: ['Maddening Cacophony', 'Coral Merfolk'], battlefield: lands(1) } }, 8)), 3);
    expect(logs(s).some((l) => /casts Maddening Cacophony/.test(l))).toBe(true);
    expect(logs(s).some((l) => /casts Coral Merfolk/.test(l))).toBe(false);
    expect(winner(s)).toBe('p2');
  }, 60000);
});

describe('making the opponent draw from an empty library', () => {
  it("Jace, Memory Adept at 7, Alice's library 15: the -7 at Alice (draw twenty) wins at once", () => {
    const s = run((libs({ p2: { battlefield: [walker('Jace, Memory Adept', 7), ...lands(3)] } }, 15)), 2);
    expect(logs(s).some((l) => /activates Jace, Memory Adept targeting Alice: -7/.test(l))).toBe(true);
    expect(winner(s)).toBe('p2');
  }, 60000);
});

describe('never milling itself out', () => {
  it('Grapple with the Past ("Mill three cards") is not cast with three cards left after its draw', () => {
    const s = run(sc({ p2: { hand: ['Grapple with the Past'], graveyard: ['Grizzly Bears'], battlefield: lands(2, 'Forest') } }, { p2: 4 }), 2);
    expect(logs(s).some((l) => /casts Grapple with the Past/.test(l))).toBe(false);
  }, 60000);
});
