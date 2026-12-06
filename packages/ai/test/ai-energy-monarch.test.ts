/**
 * The computer and player resources:
 *  - energy (CR 107.14): "you may pay any amount of {E}" for "that much damage" (Harnessed Lightning) is read as the energy the computer will have, so the
 *    spell is cast on a creature it can kill, and only the energy that kills the creature is paid; the rest is kept;
 *  - the monarch (CR 724.2) and the initiative (CR 725.2) pass with combat damage to the computer: a cheap creature blocks to keep them.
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
function attackBob(s: S, theirs: string): S {
  for (let i = 0; i < 200 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
  s = ans(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, theirs, 'battlefield', 'p1'), defender: 'p2' }] });
  for (let i = 0; i < 200 && s.turn.number === 1 && !s.result; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
  return s;
}

describe('the computer spends energy for value and keeps the rest (CR 107.14, 118.12)', () => {
  it('Harnessed Lightning kills a Grizzly Bears for 2 energy and the computer keeps the other 5', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Harnessed Lightning'], battlefield: lands(2, 'Mountain') } });
    s.players[1]!.counters['energy'] = 4;
    s = run(s, 2, (x) => zone(x, 'Harnessed Lightning') === 'graveyard');
    expect(zone(s, 'Grizzly Bears')).toBe('graveyard');
    expect(energy(s)).toBe(5);
  });
  it('with no energy before, Harnessed Lightning pays all 3 it gets to kill a Hill Giant', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Harnessed Lightning'], battlefield: lands(2, 'Mountain') } });
    s = run(s, 2, (x) => zone(x, 'Harnessed Lightning') === 'graveyard');
    expect(zone(s, 'Hill Giant')).toBe('graveyard');
    expect(energy(s)).toBe(0);
  });
});

describe('the computer keeps the monarch (CR 724.2)', () => {
  it('a Llanowar Elves blocks an attacking Grizzly Bears so the computer stays the monarch', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Llanowar Elves', ...lands(2)] } });
    s.designations.monarch = 'p2';
    s = attackBob(s, 'Grizzly Bears');
    expect(logs(s)).toContain('Bob blocks: Llanowar Elves blocks Grizzly Bears.');
    expect(s.designations.monarch).toBe('p2');
  });
  it('a Grizzly Bears is not thrown in front of a Hill Giant at 20 life just for the monarch', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Grizzly Bears', ...lands(2)] } });
    s.designations.monarch = 'p2';
    s = attackBob(s, 'Hill Giant');
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
    expect(s.designations.monarch).toBe('p1');
  });
});
