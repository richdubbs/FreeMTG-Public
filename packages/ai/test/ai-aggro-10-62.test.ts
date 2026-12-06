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
const target = (s: GameState, spell: string): string => (logs(s).find((l) => l.includes(`casts ${spell} targeting`)) ?? '').replace(/.*targeting /, '');

describe('10-62: removal on a creature that leaves something behind', () => {
  it('Lightning Bolt goes at Vampire Nighthawk, not at Thragtusk (which leaves a 3/3 Beast)', () => {
    let s = sc({ p1: { battlefield: ['Thragtusk', 'Vampire Nighthawk', ...lands(3, 'Forest')] }, p2: { hand: ['Lightning Bolt'], battlefield: lands(1, 'Mountain'), library: lands(5, 'Mountain') } });
    s = run(s, 2);
    expect(target(s, 'Lightning Bolt'), tail(s)).toMatch(/^Vampire Nighthawk/);
  });
  it('Swords to Plowshares (exile) on Thragtusk counts the Beast too: Vampire Nighthawk is exiled', () => {
    let s = sc({ p1: { battlefield: ['Thragtusk', 'Vampire Nighthawk', ...lands(3, 'Forest')] }, p2: { hand: ['Swords to Plowshares'], battlefield: lands(1, 'Plains'), library: lands(5, 'Plains') } });
    s = run(s, 2);
    expect(target(s, 'Swords to Plowshares'), tail(s)).toMatch(/^Vampire Nighthawk/);
  });
  it('a lone Thragtusk is still a target', () => {
    let s = sc({ p1: { battlefield: ['Thragtusk', ...lands(3, 'Forest')] }, p2: { hand: ['Lightning Bolt'], battlefield: lands(1, 'Mountain'), library: lands(5, 'Mountain') } });
    s = run(s, 2);
    expect(target(s, 'Lightning Bolt'), tail(s)).toMatch(/^(Thragtusk|Alice)/);
  });
});


describe('10-62: Goblin Bushwhacker kicked only for an attack', () => {
  const bob = (opp: string[], hand: string[]): S => run(sc({ p1: { battlefield: [...opp, ...lands(1, 'Plains')] }, p2: { hand, battlefield: [...lands(1, 'Mountain'), 'Savannah Lions'], library: lands(5, 'Mountain') } }), 2);
  it('against an untapped Air Elemental: no kick, Raging Goblin cast with the other Mountain', () => {
    const s = bob(['Air Elemental'], ['Goblin Bushwhacker', 'Raging Goblin']);
    expect(has(s, /casts Goblin Bushwhacker kicked/), tail(s)).toBe(false);
    expect(has(s, /Bob casts Raging Goblin/), tail(s)).toBe(true);
  });
  it('against an empty board: kicked, and everything attacks with haste', () => {
    const s = bob([], ['Goblin Bushwhacker']);
    expect(has(s, /casts Goblin Bushwhacker kicked/), tail(s)).toBe(true);
    expect(has(s, /Bob attacks with Savannah Lions .*Goblin Bushwhacker/), tail(s)).toBe(true);
  });
  it('Shock clears the Grizzly Bears first, then kicked and attacking', () => {
    const s = bob(['Grizzly Bears'], ['Goblin Bushwhacker', 'Shock']);
    expect(has(s, /casts Goblin Bushwhacker kicked/), tail(s)).toBe(true);
    expect(has(s, /Bob attacks with/), tail(s)).toBe(true);
  });
});
