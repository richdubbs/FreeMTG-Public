/**
 * The computer and cost changes from permanents (CR 601.2f, 118.7): the X it can pay for is what is left after the whole cost, the increase included, so a
 * creature that gets its size from X is not cast at X = 0 under Sphere of Resistance (it would die at once, CR 704.5f).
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else if (k === 'yesNo') s = ans(s, { kind: 'yesNo', yes: false });
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const where = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === 'p2')?.zone;

describe('the computer and cost increases', () => {
  it('CR 601.2f, 704.5f: keeps Walking Ballista in hand when Sphere of Resistance leaves no mana for X', () => {
    let s = sc({ p1: { battlefield: ['Sphere of Resistance'] }, p2: { hand: ['Walking Ballista'], battlefield: L(1, 'Forest'), library: L(10, 'Forest') } });
    s = run(s, 2);
    expect(where(s, 'Walking Ballista')).toBe('hand');
  });

  it('CR 601.2f: casts Walking Ballista with X = 1 under Sphere of Resistance once it has the mana', () => {
    let s = sc({ p1: { battlefield: ['Sphere of Resistance'] }, p2: { hand: ['Walking Ballista'], battlefield: L(2, 'Forest'), library: L(10, 'Forest') } });
    s = run(s, 2);
    expect(where(s, 'Walking Ballista')).toBe('battlefield');
    expect(s.log.some((e) => /Bob casts Walking Ballista with X = 1/.test(e.text))).toBe(true);
  });
});
