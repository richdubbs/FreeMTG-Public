/**
 * Terastodon ("destroy up to three target noncreature permanents. For each permanent put into a graveyard this way, its controller creates a 3/3 green
 * Elephant creature token"; CR 603.3d, 111.1): the computer does not hand the opponent three 3/3s for three of their lands; with lands to spare it destroys
 * its own and gets the Elephants itself.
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn = 2): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const show = (s: S): string => logs(s).slice(-12).join(' | ');
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const count = (s: GameState, p: string, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.defs[s.objects[id]!.defId]?.name === name).length;
const elephants = (s: GameState, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && /Elephant/.test(s.defs[s.objects[id]!.defId]?.name ?? '')).length;

describe('Terastodon', () => {
  it('with 12 Forests it destroys three of its own and gets the three Elephants; the opponent gets none', () => {
    const s = run(sc({ p1: { battlefield: [...L(5, 'Mountain'), 'Grizzly Bears'] }, p2: { hand: ['Terastodon'], battlefield: L(12, 'Forest'), library: L(10, 'Forest') } }));
    expect(logs(s).some((t) => /casts Terastodon/.test(t)), show(s)).toBe(true);
    expect(elephants(s, 'p1'), show(s)).toBe(0);
    expect(elephants(s, 'p2'), show(s)).toBe(3);
    expect(count(s, 'p1', 'Mountain')).toBe(5);
  });
  it('at 4 life against six attackers, on eight lands, it makes three Elephants of its own to block with', () => {
    const p1 = { battlefield: [...L(6, 'Mountain'), 'Grizzly Bears', 'Grizzly Bears', 'Raging Goblin', 'Raging Goblin', 'Centaur Courser', 'Hill Giant'] };
    const s0 = sc({ p1, p2: { hand: ['Terastodon'], battlefield: L(7, 'Forest'), library: L(10, 'Forest') } });
    s0.players[1]!.life = 4;
    const s = run(s0);
    expect(logs(s).some((t) => /casts Terastodon/.test(t)), show(s)).toBe(true);
    expect(elephants(s, 'p2'), show(s)).toBe(3);
  });
  it('on eight lands (seven Forests and its land drop) it keeps them and hands the opponent no Elephants', () => {
    const s = run(sc({ p1: { battlefield: [...L(5, 'Mountain'), 'Grizzly Bears'] }, p2: { hand: ['Terastodon'], battlefield: L(7, 'Forest'), library: L(10, 'Forest') } }));
    expect(logs(s).some((t) => /casts Terastodon/.test(t)), show(s)).toBe(true);
    expect(elephants(s, 'p1'), show(s)).toBe(0);
    expect(count(s, 'p1', 'Mountain')).toBe(5);
    expect(count(s, 'p2', 'Forest')).toBe(8);
  });
});
