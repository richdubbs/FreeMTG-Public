/**
 * The computer and cumulative upkeep (CR 702.24a): Glacial Chasm kept while the opponent's creatures would hurt, let go when it is safe; Mystic Remora
 * let go once its cost leaves the best spell in hand uncast.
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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); if (process.env.DBG9) console.log("Q", JSON.stringify({ k: v.pending!.kind, p: (v.pending as any).prompt, o: (v.pending as any).options, r: (v.pending as any).rules, min: (v.pending as any).min, max: (v.pending as any).max })?.slice(0, 600)); const a = chooseAction(v, v.pending!, 'seed'); if (process.env.DBG9) console.log("A", JSON.stringify(a).slice(0, 300)); return step(s, a); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const pastUpkeep = (n: number) => (x: S): boolean => x.turn.number === n && x.turn.step !== 'upkeep' && x.turn.step !== 'untap';

describe('fix-ai-upkeep-2: cumulative upkeep worth paying', () => {
  it('Glacial Chasm with three age counters and two Craw Wurms across: pays 6 life to keep stopping 12 damage a turn', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Craw Wurm'] }, p2: { battlefield: ['Island', { name: 'Glacial Chasm', counters: { age: 2 } }] } });
    s = run(s, 2, pastUpkeep(2));
    expect(zone(s, 'Glacial Chasm')).toBe('battlefield');
    expect(lifeOf(s, 'p2')).toBe(14);
    expect(logs(s)).toContain('Bob pays 6 life.');
  });
  it('Glacial Chasm with nothing across: the 6 life is not paid, the land goes', () => {
    let s = sc({ p2: { battlefield: ['Island', { name: 'Glacial Chasm', counters: { age: 2 } }] } });
    s = run(s, 2, pastUpkeep(2));
    expect(zone(s, 'Glacial Chasm')).toBe('graveyard');
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Mystic Remora at four age counters with five lands and Hill Giant in hand: let go, the Giant is cast', () => {
    let s = sc({ p2: { hand: ['Hill Giant'], battlefield: [...lands(5, 'Mountain'), { name: 'Mystic Remora', counters: { age: 3 } }] } });
    s = run(s, 2);
    expect(zone(s, 'Mystic Remora')).toBe('graveyard');
    expect(zone(s, 'Hill Giant')).toBe('battlefield');
  });
  it('Mystic Remora at one age counter with the same hand: {1} is paid and the Giant still cast', () => {
    let s = sc({ p2: { hand: ['Hill Giant'], battlefield: [...lands(5, 'Mountain'), { name: 'Mystic Remora', counters: { age: 0 } }] } });
    s = run(s, 2);
    expect(zone(s, 'Mystic Remora')).toBe('battlefield');
    expect(zone(s, 'Hill Giant')).toBe('battlefield');
  });
  it('Mystic Remora at four age counters with ten lands and nothing to cast: {4} is paid', () => {
    let s = sc({ p2: { battlefield: [...lands(10), { name: 'Mystic Remora', counters: { age: 3 } }] } });
    s = run(s, 2, pastUpkeep(2));
    expect(zone(s, 'Mystic Remora')).toBe('battlefield');
  });
});
