/**
 * Ripple (CR 702.60a, 608.2d): the "you may reveal the top N cards" choice is named in the log line and in the question, with its number, instead of
 * "the optional part of the effect".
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
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const zone = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;

describe('ripple: the "you may reveal" choice', () => {
  const start = () => sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Surging Flame'], library: ['Island', 'Surging Flame', 'Island', 'Surging Flame', 'Island'], battlefield: lands(2) } });
  it('the log names the reveal and its number, not "the optional part of the effect"', () => {
    const s = run(start(), 2);
    expect(has(s, /^Bob chooses to: reveal the top 4 cards of their library \(Surging Flame\)\.$/)).toBe(true);
    expect(has(s, /optional part of the effect/)).toBe(false);
  });
  it('the question says the same', () => {
    let s = start();
    const asked: string[] = [];
    for (let i = 0; i < 400 && !s.result && s.turn.number <= 2 && asked.length === 0; i++) {
      if (s.pending.kind === 'yesNo') asked.push(String((s.pending as { prompt?: string }).prompt));
      const k = s.pending.kind;
      s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
    }
    expect(asked[0]).toMatch(/^Surging Flame: you may reveal the top 4 cards of your library\. Do you\?/);
  });
});
