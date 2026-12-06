/**
 * The computer and an opponent's permanent that turns a search of its own library against it (CR 701.23a, 724.2): it does not cast Rampant Growth or crack
 * Evolving Wilds into Opposition Agent (the opponent would pick the land and play it) or Ob Nixilis, Unshackled (a creature and 10 life); without them, it does.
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

describe('the computer and searches turned against it', () => {
  it('CR 724.2: keeps Rampant Growth in hand while the opponent has Opposition Agent', () => {
    let s = sc({ p1: { battlefield: ['Opposition Agent'] }, p2: { hand: ['Rampant Growth'], battlefield: L(2, 'Forest'), library: L(10, 'Forest') } });
    s = run(s, 2);
    expect(where(s, 'Rampant Growth')).toBe('hand');
  });

  it('CR 603.2: keeps Rampant Growth in hand while the opponent has Ob Nixilis, Unshackled', () => {
    let s = sc({ p1: { battlefield: ['Ob Nixilis, Unshackled'] }, p2: { hand: ['Rampant Growth'], battlefield: L(2, 'Forest'), library: L(10, 'Forest') } });
    s = run(s, 2);
    expect(where(s, 'Rampant Growth')).toBe('hand');
  });

  it('CR 701.23a: does not crack Evolving Wilds into Opposition Agent', () => {
    let s = sc({ p1: { battlefield: ['Opposition Agent'] }, p2: { battlefield: ['Evolving Wilds', ...L(2, 'Forest')], library: L(10, 'Forest') } });
    s = run(s, 2);
    expect(where(s, 'Evolving Wilds')).toBe('battlefield');
  });

  it('without them: casts Rampant Growth and cracks Evolving Wilds as before', () => {
    let s = sc({ p1: { battlefield: ['Archivist of Oghma'] }, p2: { hand: ['Rampant Growth'], battlefield: ['Evolving Wilds', ...L(2, 'Forest')], library: L(10, 'Forest') } });
    s = run(s, 2);
    expect(where(s, 'Rampant Growth')).toBe('graveyard');
    expect(where(s, 'Evolving Wilds')).toBe('graveyard');
  });
});
