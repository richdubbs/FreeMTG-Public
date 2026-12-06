/**
 * The computer and "can't search libraries" (Leonin Arbiter, CR 701.23a, 101.2): it does not sacrifice Evolving Wilds for nothing while the search is
 * forbidden; it cracks it once the Arbiter is gone (and without one, as before).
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
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const where = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === 'p2')?.zone;
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('the computer under a search lock', () => {
  it('CR 701.23a: keeps Evolving Wilds uncracked while the opponent\'s Leonin Arbiter stops searching', () => {
    let s = sc({ p1: { battlefield: ['Leonin Arbiter'] }, p2: { battlefield: ['Evolving Wilds', 'Mountain'], library: L(10, 'Mountain') } });
    s = run(s, 2);
    expect(where(s, 'Evolving Wilds')).toBe('battlefield');
  });

  it('control: without the Arbiter it cracks Evolving Wilds', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { battlefield: ['Evolving Wilds', 'Mountain'], library: L(10, 'Mountain') } });
    s = run(s, 2);
    expect(where(s, 'Evolving Wilds')).toBe('graveyard');
  });
});
