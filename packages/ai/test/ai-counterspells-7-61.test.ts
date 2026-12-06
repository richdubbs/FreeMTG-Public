/**
 * A counterspell cast by exiling a second card from the hand (Force of Will, CR 118.9) is two cards for one: the computer keeps it for a spell worth that
 * much (a six-mana creature, a lethal spell), not a vanilla Hill Giant.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 40 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function cast(s: S, name: string, targets: unknown[] = []): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, s.pending.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets } : { kind: 'payCost', auto: true });
  return s;
}
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name);
const tappedIslands = (n: number) => lands(n).map((name) => ({ name, tapped: true }));
const forceCast = (s: GameState): boolean => s.log.some((e) => e.text.startsWith('Bob casts Force of Will'));

describe('Force of Will: a second card only for a spell worth it', () => {
  it('Hill Giant, the Islands tapped: the computer keeps Force of Will', () => {
    let s = sc({ p1: { battlefield: lands(4, 'Mountain'), hand: ['Hill Giant'] }, p2: { battlefield: tappedIslands(5), hand: ['Force of Will', 'Force of Will', 'Brainstorm'] } });
    s = bot(pass1(cast(s, 'Hill Giant')));
    expect(forceCast(s)).toBe(false);
    expect(find(s, 'Hill Giant', 'battlefield', 'p1')).toBeTruthy();
  });
  it('Shivan Dragon, the Islands tapped: the computer exiles a blue card and counters it', () => {
    let s = sc({ p1: { battlefield: lands(6, 'Mountain'), hand: ['Shivan Dragon'] }, p2: { battlefield: tappedIslands(5), hand: ['Force of Will', 'Force of Will', 'Brainstorm'] } });
    s = bot(pass1(cast(s, 'Shivan Dragon')));
    expect(forceCast(s)).toBe(true);
  });
  it('a lethal Lava Axe at the computer on 5 life, the Islands tapped: it counters with Force of Will', () => {
    let s = sc({ p1: { battlefield: lands(5, 'Mountain'), hand: ['Lava Axe'] }, p2: { battlefield: tappedIslands(5), hand: ['Force of Will', 'Brainstorm'] } });
    s.players[1]!.life = 5;
    s = bot(pass1(cast(s, 'Lava Axe', [{ kind: 'player', id: 'p2' }])));
    expect(forceCast(s)).toBe(true);
  });
  it('Hill Giant with the Islands untapped: Force of Will is cast for its mana cost', () => {
    let s = sc({ p1: { battlefield: lands(4, 'Mountain'), hand: ['Hill Giant'] }, p2: { battlefield: lands(5), hand: ['Force of Will', 'Brainstorm'] } });
    s = bot(pass1(cast(s, 'Hill Giant')));
    expect(forceCast(s)).toBe(true);
    expect(s.log.some((e) => e.text.includes('cost of Force of Will'))).toBe(false);
  });
});
