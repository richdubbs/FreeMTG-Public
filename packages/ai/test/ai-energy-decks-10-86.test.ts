/**
 * The computer with an energy deck (CR 107.14): Bristling Hydra's "Pay {E}{E}{E}: Put a +1/+1 counter on this creature. It gains hexproof until end of
 * turn." is kept as a shield and used in answer to removal aimed at it (CR 702.11b, 608.2b); Galvanic Discharge pays only the energy that kills its
 * target, a planeswalker's loyalty too (CR 120.3c, 704.5i), and while it waits in hand keeps only the energy it could need; Static Prison waits for a target and is kept by paying its energy.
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Forest'): string[] => Array(n).fill(name) as string[];
const energy = (s: GameState, p = 'p2'): number => s.players.find((x) => x.id === p)!.counters['energy'] ?? 0;
const named = (s: GameState, name: string) => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name);

const HYDRA = 'Pay {E}{E}{E}: Put a +1/+1 counter on Bristling Hydra. It gains hexproof until end of turn.';
const hydraUsed = (s: GameState): boolean => logs(s).some((l) => l.includes(HYDRA));

/** Alice casts Murder on Bob's Bristling Hydra in her first main phase; the computer may answer; until the stack is empty. */
function murderHydra(energyCount: number): { s: S; hydra: string } {
  let s = sc({ p2: { battlefield: ['Bristling Hydra', ...lands(4)] }, p1: { battlefield: lands(3, 'Swamp'), hand: ['Murder'] } });
  s.players[1]!.counters['energy'] = energyCount;
  const hydra = named(s, 'Bristling Hydra')[0]!.id;
  s = step(s, { type: 'cast', player: 'p1', card: named(s, 'Murder')[0]!.id });
  s = ans(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: hydra }] });
  for (let i = 0; i < 5 && s.pending.player === 'p1' && s.pending.kind === 'payCost'; i++) s = ans(s, { kind: 'payCost', auto: true });
  s = run(s, 1, (x) => x.zones.stack.length === 0);
  return { s, hydra };
}

describe('Bristling Hydra keeps its energy as a shield (CR 702.11b, 608.2b)', () => {
  it('with 3 energy it answers Murder with hexproof and lives', () => {
    const { s, hydra } = murderHydra(3);
    expect(hydraUsed(s)).toBe(true);
    expect(s.objects[hydra]?.zone).toBe('battlefield');
    expect(logs(s).some((l) => /^Murder fizzles/.test(l))).toBe(true);
    expect(energy(s)).toBe(0);
  });
  it('with 3 energy it does not spend them on a counter while nothing threatens it, and attacks', () => {
    let s = sc({ p2: { battlefield: ['Bristling Hydra', ...lands(4)] }, p1: { battlefield: lands(3, 'Swamp'), hand: ['Murder'] } });
    s.players[1]!.counters['energy'] = 3;
    s = run(s, 2);
    expect(hydraUsed(s)).toBe(false);
    expect(energy(s)).toBe(3);
    expect(s.players[0]!.life).toBe(16);
  });
  it('with 6 energy it grows once and keeps 3 for the shield', () => {
    let s = sc({ p2: { battlefield: ['Bristling Hydra', ...lands(4)] }, p1: { battlefield: lands(3, 'Swamp'), hand: ['Murder'] } });
    s.players[1]!.counters['energy'] = 6;
    s = run(s, 2);
    expect(named(s, 'Bristling Hydra')[0]!.counters['+1/+1']).toBe(1);
    expect(energy(s)).toBe(3);
  });
});

describe('Galvanic Discharge pays the energy that kills, no more (CR 120.3, 704.5g, 704.5i)', () => {
  it('on a 4-loyalty planeswalker, 4 of 8 energy', () => {
    let s = sc({ p2: { battlefield: lands(2, 'Mountain'), hand: ['Galvanic Discharge'] }, p1: { battlefield: [{ name: 'Ajani Goldmane', counters: { loyalty: 4 } }] } });
    s.players[1]!.counters['energy'] = 5;
    s = run(s, 2);
    expect(logs(s)).toContain('Galvanic Discharge deals 4 damage to Ajani Goldmane (4 loyalty removed).');
    expect(energy(s)).toBe(4);
  });
  it('on the Serra Angel rather than the Grizzly Bears, 4 of 5 energy', () => {
    let s = sc({ p2: { battlefield: lands(2, 'Mountain'), hand: ['Galvanic Discharge'] }, p1: { battlefield: ['Grizzly Bears', 'Serra Angel'] } });
    s.players[1]!.counters['energy'] = 2;
    s = run(s, 2);
    expect(logs(s)).toContain('Galvanic Discharge deals 4 damage to Serra Angel.');
    expect(energy(s)).toBe(1);
  });
});

describe('a Galvanic Discharge in hand keeps only the energy it could need (CR 107.14, 120.3)', () => {
  it('Longtusk Cub with 12 energy grows while the opponent has no creature, and 3 energy stay', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { hand: ['Galvanic Discharge'], battlefield: ['Longtusk Cub', ...lands(2)] } });
    s.players[1]!.counters['energy'] = 12;
    s = run(s, 2);
    expect(named(s, 'Longtusk Cub')[0]!.counters['+1/+1']).toBe(4);
    expect(named(s, 'Galvanic Discharge')[0]!.zone).toBe('hand');
    expect(energy(s)).toBeGreaterThanOrEqual(3);
  });
  it('keeps 5 for a Discharge that must kill an 8-toughness creature', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 6 } }] }, p2: { hand: ['Galvanic Discharge'], battlefield: ['Longtusk Cub', ...lands(1)] } });
    s.players[1]!.counters['energy'] = 6;
    s = run(s, 1);
    expect(named(s, 'Longtusk Cub')[0]!.counters['+1/+1'] ?? 0).toBe(0);
    expect(energy(s)).toBe(6);
  });
});

describe('Static Prison', () => {
  it('exiles the Serra Angel and pays 1 energy at the next first main phase to stay', () => {
    let s = sc({ p2: { battlefield: lands(2, 'Plains'), hand: ['Static Prison'] }, p1: { battlefield: ['Serra Angel'] } });
    s = run(s, 4);
    expect(named(s, 'Serra Angel')[0]!.zone).toBe('exile');
    expect(named(s, 'Static Prison')[0]!.zone).toBe('battlefield');
    expect(energy(s)).toBe(1);
  });
  it('is kept in hand while the opponent has no nonland permanent (its enter trigger would be removed, CR 603.3d)', () => {
    let s = sc({ p2: { battlefield: lands(2, 'Plains'), hand: ['Static Prison'] }, p1: { battlefield: lands(2, 'Swamp') } });
    s = run(s, 2);
    expect(named(s, 'Static Prison')[0]!.zone).toBe('hand');
  });
  it('keeps the energy it needs to stay: no Thopter from Whirler Virtuoso that would leave it unpaid', () => {
    let s = sc({ p2: { battlefield: ['Whirler Virtuoso', ...lands(2, 'Plains'), ...lands(2, 'Island')], hand: ['Static Prison'] }, p1: { battlefield: ['Serra Angel'] } });
    s.players[1]!.counters['energy'] = 1;
    s = run(s, 4);
    expect(named(s, 'Static Prison')[0]!.zone).toBe('battlefield');
    expect(named(s, 'Serra Angel')[0]!.zone).toBe('exile');
    expect(energy(s)).toBeGreaterThanOrEqual(1);
  });
  it("Guide of Souls' attack payment is declined when it would leave Static Prison unpaid", () => {
    let s = sc({ p2: { battlefield: ['Guide of Souls', 'Hill Giant', ...lands(2, 'Plains')], hand: ['Static Prison'] }, p1: { battlefield: ['Serra Angel'] } });
    s.players[1]!.counters['energy'] = 1; // 3 once Static Prison enters
    s = run(s, 2);
    expect(named(s, 'Serra Angel')[0]!.zone).toBe('exile');
    expect(logs(s).some((l) => /pays 3 energy \(cost of Guide of Souls/.test(l))).toBe(false);
    expect(energy(s)).toBe(3);
  });
});
