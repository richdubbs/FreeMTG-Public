/**
 * The computer keeps an X burn spell rather than aim it at a player for 1 or 2 (CR 107.3): Fireball for 1 and Blaze for 2 at 20 life waste the card,
 * which grows with its mana. A shot that wins, one at a creature it kills, and a bigger X at the face are still cast.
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

const endOf2 = (x: S): boolean => x.turn.number === 2 && x.turn.step === 'end';

describe('the computer and a small X at the face', () => {
  it('Fireball with 2 mana, Alice at 20, nothing to kill: kept', () => {
    const t = run(sc({ p2: { hand: ['Fireball'], battlefield: lands(1) } }), 2, endOf2);
    expect(cast(t, 'Fireball')).toBeUndefined();
  });
  it('Blaze with 3 mana, Alice at 20 behind a Serra Angel it cannot kill: kept', () => {
    const t = run(sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Blaze'], battlefield: lands(2) } }), 2, endOf2);
    expect(cast(t, 'Blaze')).toBeUndefined();
  });
  it('Fireball with 2 mana, Alice at 1: X = 1 at Alice, wins', () => {
    const s = sc({ p2: { hand: ['Fireball'], battlefield: lands(1) } });
    s.players[0]!.life = 1;
    const t = run(s, 2, endOf2);
    expect(cast(t, 'Fireball')).toBe('Bob casts Fireball with X = 1 targeting Alice.');
    expect(t.result?.winner).toBe('p2');
  });
  it('Fireball with 2 mana at a Llanowar Elves: X = 1 kills it', () => {
    const t = run(sc({ p1: { battlefield: ['Llanowar Elves'] }, p2: { hand: ['Fireball'], battlefield: lands(1) } }), 2, endOf2);
    expect(cast(t, 'Fireball')).toBe('Bob casts Fireball with X = 1 targeting Llanowar Elves.');
  });
  it('Fireball with 7 mana, Alice at 20: X = 6 at Alice, as before', () => {
    const t = run(sc({ p2: { hand: ['Fireball'], battlefield: lands(6) } }), 2, endOf2);
    expect(cast(t, 'Fireball')).toBe('Bob casts Fireball with X = 6 targeting Alice.');
  });
});
