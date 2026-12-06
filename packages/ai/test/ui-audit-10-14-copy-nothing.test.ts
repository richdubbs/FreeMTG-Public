/**
 * The computer and a 0/0 that may enter as a copy (Clone, Phantasmal Image, Spark Double: CR 707.5): with nothing on the battlefield it could copy, it
 * would enter as a 0/0 and be put into the graveyard at once (CR 704.5f), so it is kept in hand; once a creature it can copy is there, it is cast.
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lib = { library: lands(10, 'Wastes') };
const casts = (s: GameState): string[] => logs(s).filter((t) => /^Bob casts/.test(t));

describe('ui-audit 10-14: a copy creature with nothing to copy', () => {
  it('Clone with four Islands and no creature anywhere: not cast', () => {
    let s = sc({ p1: lib, p2: { hand: ['Clone'], battlefield: lands(4), ...lib } });
    s = run(s, 4);
    expect(casts(s)).toEqual([]);
    expect(zone(s, 'Clone')).toBe('hand');
  });
  it('Clone with four Islands when the human has Grizzly Bears: cast as a copy', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'], ...lib }, p2: { hand: ['Clone'], battlefield: lands(4), ...lib } });
    s = run(s, 2);
    expect(casts(s)).toContain('Bob casts Clone.');
    expect(zone(s, 'Clone')).toBe('battlefield');
  });
  it('Spark Double copies only its own: with only the human\'s Grizzly Bears it is not cast', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'], ...lib }, p2: { hand: ['Spark Double'], battlefield: lands(4), ...lib } });
    s = run(s, 4);
    expect(casts(s)).toEqual([]);
  });
});
