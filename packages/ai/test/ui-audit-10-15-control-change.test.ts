/**
 * The computer and a creature it controls only until end of turn (Act of Treason, Threaten, Zealous Conscripts; CR 611.2a, 613.1b, 514.2): the creature goes
 * back to its owner at the cleanup, so it never blocks on the opponent's next turn and losing it in combat costs the computer nothing. It attacks with it.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides, until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const attackLine = (s: GameState): string | undefined => logs(s).find((l) => /^Bob attacks with/.test(l));

describe('10-15: the computer attacks with a creature it borrowed until end of turn', () => {
  it('Act of Treason on a tapped Grizzly Bears while Alice has another untapped one: the borrowed Bears attacks', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Grizzly Bears', tapped: true }, 'Grizzly Bears'] }, p2: { hand: ['Act of Treason'], battlefield: lands(3) } });
    s = run(s, 2);
    expect(logs(s).some((l) => /^Bob casts Act of Treason targeting Grizzly Bears/.test(l))).toBe(true);
    expect(attackLine(s)).toMatch(/Grizzly Bears/);
  });
  it('Zealous Conscripts taking a Grizzly Bears: both attack, the borrowed one as well', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Grizzly Bears', tapped: true }, 'Grizzly Bears'] }, p2: { hand: ['Zealous Conscripts'], battlefield: lands(5) } });
    s = run(s, 2);
    expect(logs(s).some((l) => /Zealous Conscripts triggers targeting Grizzly Bears/.test(l))).toBe(true);
    expect(attackLine(s)).toMatch(/Grizzly Bears/);
  });
});
