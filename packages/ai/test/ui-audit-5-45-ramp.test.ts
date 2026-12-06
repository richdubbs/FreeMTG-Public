/**
 * 5-45: early mana rocks. A noncreature mana source that taps for mana the turn it enters (Sol Ring) is cast before the other plays it leaves payable
 * (CR 302.6, 605.3a), and not when casting it first would cost one of them.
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
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const bf = (s: GameState, p: string) => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === p).map((o) => s.defs[o.defId]!.name);
const casts = (s: GameState) => s.log.map((e) => e.text).filter((t) => /Bob casts|Bob plays/.test(t));

describe('ui-audit-5-45 ramp', () => {
  it('one Forest and a Forest to play, Sol Ring and Grizzly Bears in hand: Sol Ring first, then the Bears', () => {
    let s = sc({ p2: { hand: ['Sol Ring', 'Grizzly Bears'], battlefield: ['Forest'], library: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2')).toEqual(expect.arrayContaining(['Sol Ring', 'Grizzly Bears']));
    expect(casts(s).filter((t) => /casts/.test(t))).toEqual(['Bob casts Sol Ring.', 'Bob casts Grizzly Bears.']);
  });
  it('two Forests, Sol Ring and a {G}{G} creature: the creature, since Sol Ring first would leave only one green', () => {
    let s = sc({ p2: { hand: ['Sol Ring', 'Kalonian Tusker'], battlefield: ['Forest'], library: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2')).toContain('Kalonian Tusker');
  });
  it('defending at 6 life against Craw Wurm: Wall of Wood over Cultivate', () => {
    let s = sc({ life: 6, p1: { battlefield: ['Craw Wurm'] }, p2: { hand: ['Cultivate', 'Wall of Wood'], battlefield: ['Forest', 'Forest'], library: ['Forest', 'Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2')).toContain('Wall of Wood');
  });
});
