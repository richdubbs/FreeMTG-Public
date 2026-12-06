/**
 * Spells-matter: a cheap instant (Opt) is not spent at the end of the opponent's turn while a creature with "Whenever you cast an instant or sorcery
 * spell" (Talrand, Sky Summoner; Young Pyromancer) waits in hand and can be cast next turn. Cast after it, the spell also makes a token (CR 603.2).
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const tail = (s: GameState): string => logs(s).slice(-16).join(' | ');
const count = (s: GameState, re: RegExp): number => logs(s).filter((l) => re.test(l)).length;

describe('10-823: cantrips wait for the "whenever you cast" creature in hand', () => {
  it('Talrand in hand: no Opt at the end of the opponent\'s turn; Talrand first, then the Opts make Drakes', () => {
    let s = sc({ p2: { hand: ['Talrand, Sky Summoner', 'Opt', 'Opt', 'Island'], battlefield: [...lands(2, 'Island'), 'Mountain'], library: lands(8, 'Island') } });
    // Talrand taps out on turn 2; the Opts follow at the end of Alice's next turn
    s = run(s, 5);
    expect(before(s, /Bob casts Talrand/, /Bob casts Opt/), tail(s)).toBe(true);
    expect(count(s, /creates a Drake token/), tail(s)).toBe(2);
  });
  it('Young Pyromancer in hand: Opt waits, then cast after it makes an Elemental', () => {
    let s = sc({ p2: { hand: ['Young Pyromancer', 'Opt', 'Island'], battlefield: ['Island', 'Mountain'], library: lands(8, 'Island') } });
    s = run(s, 3);
    expect(before(s, /Bob casts Young Pyromancer/, /Bob casts Opt/), tail(s)).toBe(true);
    expect(count(s, /creates an Elemental token/), tail(s)).toBe(1);
  });
  it('with no such creature in hand, Opt is still cast at the end of the opponent\'s turn', () => {
    let s = sc({ p2: { hand: ['Opt', 'Island'], battlefield: [...lands(2, 'Island')], library: lands(8, 'Island') } });
    s = run(s, 1);
    expect(count(s, /Bob casts Opt/), tail(s)).toBe(1);
  });
});
