/**
 * The computer's discard choices:
 *  - Thoughtseize and Duress (CR 701.9a, 608.2d): the computer takes the human's best card from the revealed hand, not the worst;
 *  - discarding (CR 514.1, 701.9a): a card that still does something from the graveyard (madness it can pay now, flashback) goes first.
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
function bot1(s: S): S { const v = viewFor(s, "p2"); return step(s, chooseAction(v, v.pending!, "seed")); }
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
const gy = (s: GameState, p: string): string[] => s.zones.graveyard[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const BOB = { chooseTargets: () => ({ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }) };

describe('fix-ai-discard', () => {
  it('Thoughtseize: the computer takes the human\'s best card (Shivan Dragon), not Lightning Bolt', () => {
    let s = sc({ p1: { hand: ['Swamp', 'Llanowar Elves', 'Lightning Bolt', 'Shivan Dragon'], battlefield: lands(6, 'Mountain') }, p2: { hand: ['Thoughtseize'], battlefield: lands(3, 'Swamp') } });
    s = run(s, 2, (x) => x.zones.graveyard.p1!.length >= 1);
    expect(gy(s, 'p1')).toEqual(['Shivan Dragon']);
  });
  it('Duress: the computer takes Wrath of God, not a Shock', () => {
    let s = sc({ p1: { hand: ['Swamp', 'Llanowar Elves', 'Lightning Bolt', 'Wrath of God', 'Shock'], battlefield: lands(6, 'Plains') }, p2: { hand: ['Duress'], battlefield: [...lands(3, 'Swamp'), 'Grizzly Bears', 'Hill Giant'] } });
    s = run(s, 2, (x) => x.zones.graveyard.p1!.length >= 1);
    expect(gy(s, 'p1')).toEqual(['Wrath of God']);
  });
  it('Mind Rot: the computer discards Fiery Temper and casts it for its madness cost', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Lightning Bolt', 'Fiery Temper', 'Shivan Dragon', 'Hill Giant'], battlefield: lands(3, 'Mountain') } });
    s = cast(s, 'Mind Rot', BOB);
    // the Lightning Bolt it would also lose goes at Alice first, so the graveyard count is no longer the stop
    s = run(s, 1, (x) => logs(x).some((t) => /casts Fiery Temper/.test(t)));
    expect(logs(s).some((t) => /Bob discards .*Fiery Temper/.test(t))).toBe(true);
    expect(logs(s).some((t) => /Bob casts Fiery Temper .*madness/.test(t))).toBe(true);
  });
  it('Mind Rot with no mana open: Fiery Temper is not thrown away for nothing', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Mountain', 'Fiery Temper', 'Shivan Dragon', 'Grizzly Bears'], battlefield: [...lands(3, 'Mountain').map((name) => ({ name, tapped: true }))] } });
    s = cast(s, 'Mind Rot', BOB);
    s = run(s, 1, (x) => x.zones.graveyard.p2!.length >= 2);
    expect(gy(s, 'p2')).not.toContain('Fiery Temper');
  });
  it('Mind Rot: a flashback card the computer can cast later (Firebolt) is discarded before Lightning Bolt', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Lightning Bolt', 'Firebolt', 'Shivan Dragon', 'Hill Giant'], battlefield: lands(5, 'Mountain') } });
    s = cast(s, 'Mind Rot', BOB);
    s = run(s, 1, (x) => x.zones.graveyard.p2!.length >= 2);
    expect(gy(s, 'p2')).toContain('Firebolt');
    expect(gy(s, 'p2')).not.toContain('Lightning Bolt');
  });
  it('hand size: the computer discards Fiery Temper at cleanup and casts it with madness, keeping Lightning Bolt', () => {
    let s = sc({ p2: { hand: ['Mountain', 'Shivan Dragon', 'Shivan Dragon', 'Hill Giant', 'Hill Giant', 'Lightning Bolt', 'Grizzly Bears', 'Fiery Temper'], battlefield: lands(1, 'Mountain') } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob discards Fiery Temper to hand size.');
    expect(handOf(s, 'p2')).toContain('Lightning Bolt');
  });
  it('Faithless Looting while flooded: the computer discards lands and keeps its spells', () => {
    let s = sc({ p2: { hand: ['Faithless Looting', 'Mountain', 'Mountain', 'Lightning Bolt'], battlefield: lands(6, 'Mountain'), library: ['Shivan Dragon', 'Hill Giant'] } });
    s = run(s, 2, (x) => x.zones.graveyard.p2!.length >= 3);
    expect(logs(s)).toContain('Bob discards Mountain, Plains.');
    expect(handOf(s, 'p2')).toContain('Lightning Bolt');
  });
});
