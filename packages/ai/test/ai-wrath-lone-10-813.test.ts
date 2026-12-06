/**
 * Wrath of God (CR 701.8a) on the opponent's one small creature while the computer is at a healthy life total spends a whole board wipe on a single
 * card: the computer holds it for more creatures, unless that creature is a real clock (big, or the computer's life is low).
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
const wrath = (s: GameState): boolean => logs(s).some((t) => /Bob casts Wrath of God/.test(t));
function game(theirs: string[], life = 20): S {
  const s = sc({ p1: { battlefield: [...L(5, 'Mountain'), ...theirs], hand: ['Hill Giant', 'Hill Giant'], library: L(10, 'Mountain') }, p2: { hand: ['Wrath of God'], battlefield: L(6, 'Plains'), library: L(10, 'Plains') } });
  s.players[1]!.life = life;
  return run(s);
}

describe('Wrath of God and a lone creature', () => {
  it('at 20 life, the opponent\'s only creature a Hill Giant: no Wrath', () => {
    const s = game(['Hill Giant']);
    expect(wrath(s), show(s)).toBe(false);
  });
  it('at 6 life, the same Hill Giant: Wrath', () => {
    const s = game(['Hill Giant'], 6);
    expect(wrath(s), show(s)).toBe(true);
  });
  it('at 20 life against Hill Giant and Craw Wurm: Wrath', () => {
    const s = game(['Hill Giant', 'Craw Wurm']);
    expect(wrath(s), show(s)).toBe(true);
  });
});
