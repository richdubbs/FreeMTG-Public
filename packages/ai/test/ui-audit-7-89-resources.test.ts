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

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const energy = (s: GameState, p = 'p2'): number => s.players.find((x) => x.id === p)!.counters['energy'] ?? 0;
/** Alice attacks the computer with `theirs` on turn 1; the computer blocks as it likes; to the end of the turn. */
const named = (s: GameState, name: string, owner?: string) => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))!;


describe('a shield counter stops the next damage or destruction (CR 122.1c)', () => {
  it('Doom Blade goes to the Grizzly Bears, not to a Serra Angel with a shield counter', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Grizzly Bears'] }, p2: { hand: ['Doom Blade'], battlefield: lands(2, 'Swamp') } });
    named(s, 'Serra Angel').counters['shield'] = 1;
    s = run(s, 3, (x) => zone(x, 'Doom Blade') === 'graveyard');
    expect(zone(s, 'Grizzly Bears')).toBe('graveyard');
    expect(named(s, 'Serra Angel').counters['shield']).toBe(1);
  });
  it('Lightning Bolt is not thrown at a shielded Hill Giant', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Lightning Bolt'], battlefield: lands(1, 'Mountain') } });
    named(s, 'Hill Giant').counters['shield'] = 1;
    s = run(s, 3, (x) => zone(x, 'Lightning Bolt') === 'graveyard');
    expect(named(s, 'Hill Giant').counters['shield']).toBe(1);
  });
});

describe('energy is spent on abilities that cost only energy (CR 107.14)', () => {
  it('Whirler Virtuoso turns 6 energy into two Thopters', () => {
    let s = sc({ p1: { battlefield: [] }, p2: { battlefield: ['Whirler Virtuoso', ...lands(3)] } });
    s.players[1]!.counters['energy'] = 6;
    s = run(s, 4);
    expect(energy(s)).toBe(0);
    expect(Object.values(s.objects).filter((o) => o.kind === 'token' && o.zone === 'battlefield')).toHaveLength(2);
  });
  it('but keeps 3 energy for the Harnessed Lightning it holds (one Thopter, not two)', () => {
    let s = sc({ p1: { battlefield: [] }, p2: { hand: ['Harnessed Lightning'], battlefield: ['Whirler Virtuoso', ...lands(3, 'Mountain')] } });
    s.players[1]!.counters['energy'] = 6;
    s = run(s, 4);
    expect(energy(s)).toBe(3);
  });
  it('Aetherworks Marvel is used with 6 energy and casts a Shivan Dragon for free', () => {
    let s = sc({ p1: { battlefield: [] }, p2: { battlefield: ['Aetherworks Marvel', ...lands(3)], library: Array(8).fill('Shivan Dragon') as string[] } });
    s.players[1]!.counters['energy'] = 6;
    s = run(s, 4);
    expect(energy(s)).toBe(0);
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Shivan Dragon' && o.zone === 'battlefield')).toHaveLength(1);
  });
  it('Pentad Prism charge counters pay for a Hill Giant with two Mountains', () => {
    let s = sc({ p1: { battlefield: [] }, p2: { hand: ['Hill Giant'], battlefield: ['Pentad Prism', ...lands(2, 'Mountain')] } });
    named(s, 'Pentad Prism').counters['charge'] = 2;
    s = run(s, 2);
    expect(zone(s, 'Hill Giant')).toBe('battlefield');
  });
});
