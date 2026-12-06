/**
 * Day and night (CR 732.2b, 702.145e) and the older werewolves: at night the computer casts one spell on its own turn, not two, when the second would make
 * it day and turn its own night faces back (Tovolar's Packleader back to a 6/6 that no longer makes Wolves). When the night faces are the opponent's, it
 * casts both and brings the day.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => { const n = (JSON.parse(l) as { name: string }).name; return n === name; })!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as unknown[]) ?? []) names.add(typeof x === 'string' ? x : (x as { name: string }).name);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 2000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
/** The face names of a player's permanents. */
const board = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.faces[s.objects[id]!.face]!.name);
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const NO = lands(10, 'Shivan Dragon');

const PACK = "Tovolar's Huntmaster // Tovolar's Packleader";
const LORD = 'Kessig Naturalist // Lord of the Ulvenwald';

describe('the computer keeps its own night (9-11)', () => {
  it("own Tovolar's Packleader at night, Grizzly Bears and Llanowar Elves in hand: one spell, still night, the Packleader stays", () => {
    let s = sc({ p1: { library: NO }, p2: { hand: ['Grizzly Bears', 'Llanowar Elves'], battlefield: [{ name: PACK, face: 1 }, ...lands(5, 'Forest')] as never, library: NO } });
    s.designations.dayNight = 'night';
    s = run(s, 2);
    expect(s.designations.dayNight).toBe('night');
    expect(board(s, 'p2')).toContain("Tovolar's Packleader");
    expect(handOf(s, 'p2')).toHaveLength(2); // one creature kept, one card drawn
  });
  it('own Lord of the Ulvenwald at night, two Llanowar Elves: one now, the other next turn, still night', () => {
    let s = sc({ p1: { library: NO }, p2: { hand: ['Llanowar Elves', 'Llanowar Elves'], battlefield: [{ name: LORD, face: 1 }, ...lands(5, 'Forest')] as never, library: NO } });
    s.designations.dayNight = 'night';
    s = run(s, 2);
    expect(board(s, 'p2').filter((n) => n === 'Llanowar Elves')).toHaveLength(1);
    s = run(s, 4);
    expect(s.designations.dayNight).toBe('night');
    expect(board(s, 'p2').filter((n) => n === 'Llanowar Elves')).toHaveLength(2);
    expect(board(s, 'p2')).toContain('Lord of the Ulvenwald');
  });
  it('an older werewolf (Merciless Predator): one spell a turn, it stays transformed', () => {
    let s = sc({ p1: { library: NO }, p2: { hand: ['Llanowar Elves', 'Llanowar Elves'], battlefield: [{ name: 'Reckless Waif // Merciless Predator', face: 1 }, ...lands(5, 'Forest')] as never, library: NO } });
    s = run(s, 3);
    expect(board(s, 'p2')).toContain('Merciless Predator');
    expect(board(s, 'p2').filter((n) => n === 'Llanowar Elves')).toHaveLength(1);
  });
  it("the opponent's Packleader at night: the computer casts both spells and the day turns it back", () => {
    let s = sc({ p1: { battlefield: [{ name: PACK, face: 1 }] as never, library: NO }, p2: { hand: ['Llanowar Elves', 'Llanowar Elves'], battlefield: ['Grizzly Bears', ...lands(5, 'Forest')], library: NO } });
    s.designations.dayNight = 'night';
    s = run(s, 2);
    expect(board(s, 'p2').filter((n) => n === 'Llanowar Elves')).toHaveLength(2);
    expect(s.turn.number).toBe(3); // the next turn's untap step has made it day
    expect(s.designations.dayNight).toBe('day');
    expect(board(s, 'p1')).toContain("Tovolar's Huntmaster");
  });
});
