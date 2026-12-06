/**
 * "Counter target spell unless its controller pays {X}" (Syncopate, CR 107.3, 118.12a): the computer reads the price as the X it casts the spell for, not as
 * 1, so it counters a Shivan Dragon when the human cannot pay that much; the question to the human names the spell they lose if they don't pay.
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
const syncopated = (s: GameState): boolean => s.log.some((e) => e.text.startsWith('Bob casts Syncopate'));

describe('Syncopate: the computer reads {X} as the X it can pay', () => {
  it('Shivan Dragon with 2 Mountains left over, 6 Islands: Syncopate for X = 5', () => {
    let s = sc({ p1: { battlefield: lands(8, 'Mountain'), hand: ['Shivan Dragon'] }, p2: { battlefield: lands(6), hand: ['Syncopate'] } });
    s = bot(pass1(cast(s, 'Shivan Dragon')));
    expect(s.log.some((e) => e.text === 'Bob casts Syncopate with X = 5 targeting Shivan Dragon.')).toBe(true);
  });
  it('Shivan Dragon with 5 Mountains left over: kept (they would pay {5})', () => {
    let s = sc({ p1: { battlefield: lands(11, 'Mountain'), hand: ['Shivan Dragon'] }, p2: { battlefield: lands(6), hand: ['Syncopate'] } });
    s = bot(pass1(cast(s, 'Shivan Dragon')));
    expect(syncopated(s)).toBe(false);
  });
  it('the human asked to pay is told which spell is countered if they say no', () => {
    let s = sc({ p1: { battlefield: lands(10, 'Mountain'), hand: ['Lava Axe'] }, p2: { battlefield: lands(6), hand: ['Syncopate'] } });
    s.players[1]!.life = 5;
    s = pass1(bot(pass1(cast(s, 'Lava Axe', [{ kind: 'player', id: 'p2' }]))));
    expect(s.pending.kind).toBe('yesNo');
    expect(s.pending.prompt).toMatch(/^Syncopate: pay \{5\}\? If you don't, Lava Axe is countered\. \(Counter target spell unless/);
  });
});
