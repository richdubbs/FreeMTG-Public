/**
 * A spell of the opponent's that only helps the computer (Giant Growth on the computer's Serra Angel) is no threat (CR 115.1): the computer keeps its
 * counterspell for something that hurts it. A pump on the opponent's own creature in combat, or removal on the computer's creature, is still countered.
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
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const countered = (s: GameState): boolean => s.log.some((e) => /^Bob casts Counterspell/.test(e.text));

describe('the computer does not counter a spell that only helps it', () => {
  it('Giant Growth on its Serra Angel: no Counterspell', () => {
    let s = sc({ p1: { battlefield: L(2, 'Forest'), hand: ['Giant Growth'] }, p2: { battlefield: ['Serra Angel', ...L(2, 'Island')], hand: ['Counterspell'] } });
    s = bot(pass1(cast(s, 'Giant Growth', [{ kind: 'object', id: find(s, 'Serra Angel', 'battlefield', 'p2') }])));
    expect(countered(s), s.log.slice(-6).map((e) => e.text).join(' | ')).toBe(false);
  });
  it('Doom Blade on its Serra Angel: Counterspell', () => {
    let s = sc({ p1: { battlefield: L(2, 'Swamp'), hand: ['Doom Blade'] }, p2: { battlefield: ['Serra Angel', ...L(2, 'Island')], hand: ['Counterspell'] } });
    s = bot(pass1(cast(s, 'Doom Blade', [{ kind: 'object', id: find(s, 'Serra Angel', 'battlefield', 'p2') }])));
    expect(countered(s), s.log.slice(-6).map((e) => e.text).join(' | ')).toBe(true);
  });
});
