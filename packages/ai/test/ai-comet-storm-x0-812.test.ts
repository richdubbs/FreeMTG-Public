/**
 * Comet Storm (CR 702.33c, 107.3a): the computer reads "deals X damage to each of them" (a union of targets) as damage to each target, never casts
 * it at X = 0, and doesn't spend every mana on multikicker before X is chosen (which left X at 0).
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
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const cast = (s: GameState, name: string): string | undefined => logs(s).find((t) => t.startsWith(`Bob casts ${name}`));
const trim = (s: S, p: 'p1' | 'p2', n: number): S => { s.zones.library[p] = s.zones.library[p]!.slice(0, n); return s; };
const untapped = (s: GameState, name: string): number => s.zones.battlefield.filter((i) => !s.objects[i]!.tapped && s.objects[i]!.defId === name && s.objects[i]!.controller === 'p2').length;

describe('the computer and X = 0', () => {
  it('Comet Storm with only two Mountains (X = 0), Alice has Ajani, Sleeper Agent: not cast', () => {
    const s = sc({ p1: { battlefield: ['Ajani, Sleeper Agent', ...lands(3, 'Forest')] }, p2: { hand: ['Comet Storm'], battlefield: lands(2) } });
    const t = run(s, 5);
    expect(cast(t, 'Comet Storm')).toBeUndefined();
  });

  it('Comet Storm with three Mountains (X = 1) at Alice on 1 life: cast, wins', () => {
    const s = sc({ p2: { hand: ['Comet Storm'], battlefield: lands(3) } });
    s.players[0]!.life = 1;
    const t = run(s, 5);
    console.log(logs(t).slice(-60).join('\n'));
    expect(cast(t, 'Comet Storm')).toMatch(/^Bob casts Comet Storm with X = 1/);
    expect(t.result?.winner).toBe('p2');
  });

  it('Comet Storm with six Mountains, Alice has two Serra Angels: kicked once at X = 3 (not every mana into kicks, X = 0)', () => {
    const s = sc({ p1: { battlefield: ['Serra Angel', 'Serra Angel'] }, p2: { hand: ['Comet Storm'], battlefield: lands(6) } });
    const t = run(s, 5);
    expect(cast(t, 'Comet Storm')).toMatch(/^Bob casts Comet Storm with X = 3 kicked targeting /);
  });
});
