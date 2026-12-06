/**
 * The computer's X (CR 107.3): "up to X targets" read at the X it pays (Crackle with Power), no more X than kills when the mana kept pays another card
 * in hand this turn (Fireball with Counterspell or Lightning Bolt), and a "target player draws X" aimed at an opponent it decks even when the bot's own
 * library is thin (Stroke of Genius, CR 121.4, 704.5b).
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

describe('the computer choosing X', () => {
  it('Crackle with Power (up to X targets), five Mountains, Alice at 5: cast at X = 1 at Alice, wins', () => {
    const s = sc({ p2: { hand: ['Crackle with Power'], battlefield: lands(4) } });
    s.players[0]!.life = 5;
    const t = run(s, 2);
    expect(cast(t, 'Crackle with Power')).toBe('Bob casts Crackle with Power with X = 1 targeting Alice.');
    expect(t.result?.winner).toBe('p2');
  });

  it('Crackle with Power at a Serra Angel: cast, the Angel dies', () => {
    const s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Crackle with Power'], battlefield: lands(6) } });
    const t = run(s, 2);
    expect(cast(t, 'Crackle with Power')).toBe('Bob casts Crackle with Power with X = 1 targeting Serra Angel.');
    expect(t.zones.graveyard.p1!.map((i) => t.objects[i]!.defId)).toContain('Serra Angel');
  });

  it('Fireball at a Serra Angel with Counterspell in hand: X = 4, the Islands stay untapped', () => {
    const s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Fireball', 'Counterspell'], battlefield: [...lands(5), 'Island', 'Island'] } });
    const t = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(cast(t, 'Fireball')).toBe('Bob casts Fireball with X = 4 targeting Serra Angel.');
    expect(untapped(t, 'Island')).toBe(2);
  });

  it('Fireball at a Serra Angel with Lightning Bolt in hand: X = 4, a Mountain kept for the Bolt', () => {
    const s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Fireball', 'Lightning Bolt'], battlefield: lands(6) } });
    const t = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(cast(t, 'Fireball')).toBe('Bob casts Fireball with X = 4 targeting Serra Angel.');
  });

  it('Fireball with nothing else to cast: still all its mana', () => {
    const s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Fireball'], battlefield: lands(6) } });
    expect(cast(run(s, 2), 'Fireball')).toBe('Bob casts Fireball with X = 6 targeting Serra Angel.');
  });

  it('Stroke of Genius, Alice has 2 cards left, the computer 3: X = 3 at Alice, she loses', () => {
    const s = trim(trim(sc({ p2: { hand: ['Stroke of Genius'], battlefield: lands(6, 'Island') } }), 'p1', 2), 'p2', 3);
    const t = run(s, 1);
    expect(cast(t, 'Stroke of Genius')).toBe('Bob casts Stroke of Genius with X = 3 targeting Alice.');
    expect(t.result?.winner).toBe('p2');
  });

  it('Stroke of Genius, both libraries thin but Alice\'s too big to empty: not cast', () => {
    const s = trim(trim(sc({ p2: { hand: ['Stroke of Genius'], battlefield: lands(6, 'Island') } }), 'p1', 10), 'p2', 3);
    const t = run(s, 1);
    expect(cast(t, 'Stroke of Genius')).toBeUndefined();
  });
});
