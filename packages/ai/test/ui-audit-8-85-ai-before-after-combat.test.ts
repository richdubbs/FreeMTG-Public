/**
 * Creatures whose "when this enters" helps the attack are cast before combat, not after it (CR 505.1, 514.2):
 *  - a boost to the team until end of turn (Inspiring Captain), or to one attacker (Cavalry Drillmaster);
 *  - "target creature can't block this turn" on the opponent's blocker (Goblin Shortcutter, CR 509.1a).
 * A plain creature still waits for after combat.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const order = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
describe('ui-audit 8-85: what the computer casts before combat', () => {
  it('Inspiring Captain is cast before the attack, so both Bears hit for 3', () => {
    let s = sc({ p2: { hand: ['Inspiring Captain'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands(4, 'Plains')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob casts Inspiring Captain/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Cavalry Drillmaster pumps the Bear before it attacks into a Bear', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Cavalry Drillmaster'], battlefield: ['Grizzly Bears', ...lands(2, 'Plains')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob casts Cavalry Drillmaster/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
  it('Goblin Shortcutter stops the Hill Giant blocking before the Bear attacks', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Goblin Shortcutter'], battlefield: ['Grizzly Bears', ...lands(2, 'Mountain')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob casts Goblin Shortcutter/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(18);
  });
  it('a plain creature still waits until after the attack', () => {
    let s = sc({ p2: { hand: ['Hill Giant'], battlefield: ['Grizzly Bears', ...lands(4, 'Mountain')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob attacks/, /Bob casts Hill Giant/)).toBe(true);
  });
});
