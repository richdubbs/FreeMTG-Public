/**
 * Chump blocks with an aristocrats board: the computer, about to die, chumps with the creature that leaves something behind (Doomed Traveler's Spirit,
 * CR 603.6c) and keeps its "whenever another creature dies" payoff (Blood Artist, Zulaport Cutthroat), whose trigger the chump blocker's death sets off.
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
const has = (s: GameState, re: RegExp): boolean => logs(s).some((l) => re.test(l));
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const tail = (s: GameState): string => logs(s).slice(-14).join(' | ');
/** Alice attacks with the named creatures on her turn 1; then the game runs to the end of turn 1. */
function attackWith(s: S, names: string[]): S {
  for (let i = 0; i < 400 && !s.result; i++) {
    if (s.pending.kind === 'declareAttackers' && s.pending.player === 'p1') {
      s = ans(s, { kind: 'declareAttackers', attacks: names.map((n) => ({ attacker: find(s, n, 'battlefield', 'p1'), defender: 'p2' })) });
      break;
    }
    s = s.pending.player === 'p2' ? bot1(s) : step(s, { type: 'pass', player: 'p1' });
  }
  return run(s, 1);
}

describe('10-823: chump blocks keep the aristocrats payoff', () => {
  it('at 4 life against Craw Wurm: Doomed Traveler blocks, not Blood Artist', () => {
    let s = sc({ life: 4, p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: ['Doomed Traveler', 'Viscera Seer', 'Blood Artist', ...lands(2, 'Swamp')], library: lands(3, 'Swamp') } });
    s = attackWith(s, ['Craw Wurm']);
    expect(has(s, /Doomed Traveler blocks Craw Wurm/), tail(s)).toBe(true);
    expect(has(s, /Blood Artist blocks/), tail(s)).toBe(false);
  });
  it('at 4 life against Craw Wurm: Doomed Traveler blocks, not Zulaport Cutthroat', () => {
    let s = sc({ life: 4, p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: ['Zulaport Cutthroat', 'Doomed Traveler', ...lands(2, 'Swamp')], library: lands(3, 'Swamp') } });
    s = attackWith(s, ['Craw Wurm']);
    expect(has(s, /Doomed Traveler blocks Craw Wurm/), tail(s)).toBe(true);
  });
});
