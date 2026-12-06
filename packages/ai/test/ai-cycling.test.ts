/**
 * Cycling (CR 702.29a, 702.29e): the computer cycles a card it can't use soon (a spell far beyond its lands, a land once it has plenty) at the end of the
 * opponent's turn, keeps a card it can cast, and never cycles into a library too thin to draw from (CR 121.4, 704.5b).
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
/** Alice casts, paying automatically, and answers her other decisions with `answers` (by kind). */
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}

const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const cycles = (s: GameState, name: string): string[] => logs(s).filter((t) => t.startsWith(`Bob activates ${name}: `) && /cycling/i.test(t));

describe('ai-cycling', () => {
  it('Krosan Tusker with three lands is cycled at the end of the opponent\'s turn', () => {
    let s = sc({ p2: { hand: ['Krosan Tusker'], battlefield: lands(3, 'Forest') } });
    s = run(s, 1, (x) => zone(x, 'Krosan Tusker') === 'graveyard');
    expect(cycles(s, 'Krosan Tusker')).toHaveLength(1);
    expect(s.turn.number).toBe(1);
    expect(s.turn.step).toBe('end');
  });
  it('a land with cycling is cycled when the computer already has eight lands', () => {
    let s = sc({ p2: { hand: ['Tranquil Thicket'], battlefield: lands(8, 'Forest') } });
    s = run(s, 1);
    expect(cycles(s, 'Tranquil Thicket')).toHaveLength(1);
  });
  it('a land with cycling is kept with only two lands', () => {
    let s = sc({ p2: { hand: ['Tranquil Thicket'], battlefield: lands(2, 'Forest') } });
    s = run(s, 1);
    expect(cycles(s, 'Tranquil Thicket')).toHaveLength(0);
    expect(zone(s, 'Tranquil Thicket')).toBe('hand');
  });
  it('a creature it can cast next turn is kept, not cycled', () => {
    let s = sc({ p2: { hand: ['Krosan Tusker', 'Forest', 'Forest', 'Forest'], battlefield: lands(3, 'Forest') } });
    s = run(s, 1);
    expect(cycles(s, 'Krosan Tusker')).toHaveLength(0);
  });
  it('with Drake Haven out, a castable card is cycled at the end of the opponent\'s turn and the Drake is paid for', () => {
    let s = sc({ p2: { hand: ['Krosan Tusker', 'Forest', 'Forest', 'Forest'], battlefield: ['Drake Haven', ...lands(4, 'Forest')] } });
    s = run(s, 1, (x) => x.turn.step === 'cleanup');
    expect(cycles(s, 'Krosan Tusker')).toHaveLength(1);
    expect(logs(s)).toContain('Bob creates a Drake token.');
  });
  it('with Drake Haven out, a castable Archfiend of Ifnir (itself a cycling payoff) is kept to be cast', () => {
    let s = sc({ p2: { hand: ['Archfiend of Ifnir'], battlefield: ['Drake Haven', ...lands(5, 'Swamp')] } });
    s = run(s, 1);
    expect(cycles(s, 'Archfiend of Ifnir')).toHaveLength(0);
  });
  it('never cycles from a library of one card', () => {
    let s = sc({ p2: { hand: ['Krosan Tusker'], battlefield: lands(3, 'Forest') } });
    s.zones.library.p2 = s.zones.library.p2!.slice(0, 1);
    s = run(s, 1);
    expect(cycles(s, 'Krosan Tusker')).toHaveLength(0);
    expect(s.zones.library.p2).toHaveLength(1);
  });
});
