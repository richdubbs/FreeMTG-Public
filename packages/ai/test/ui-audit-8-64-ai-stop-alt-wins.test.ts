/**
 * The computer stops a coming win that is not combat damage (CR 104.2a, 104.3a): it counters the spell that would win as it resolves (Approach of the
 * Second Sun cast a second time, Coalition Victory with a land of each basic type and a creature of each color, Thassa's Oracle with a library no bigger
 * than the devotion), but lets the same spell through when it would not win yet, keeping its Counterspell; and it kills Laboratory Maniac when the
 * Maniac's controller has an empty library (their next draw wins), not the bigger creature.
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
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}
/** Alice passes priority once; the bot answers; back to Alice. */
function passOnce(s: S): S { s = pass1(s); return s.pending?.player === 'p2' ? bot(s) : s; }
function lib(s: S, p: 'p1' | 'p2', keep: number): S { const ids = s.zones.library[p]!; for (const id of ids.slice(0, ids.length - keep)) delete (s.objects as Record<string, unknown>)[id]; s.zones.library[p] = ids.slice(ids.length - keep); return s; }

const countered = (s: GameState, name: string): boolean => logs(s).some((l) => l === `${name} is countered.` || l.endsWith(`: ${name} is countered.`));
const COUNTER = { battlefield: lands(2), hand: ['Counterspell'] };
/** Alice casts `name`, then passes until the stack is empty (the computer answers each time). */
function castAll(s: S, name: string): S {
  s = cast(s, name);
  for (let i = 0; i < 10 && !s.result && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    s = s.pending.kind === 'priority' ? passOnce(s) : ans(s, { kind: s.pending.kind, ids: [] });
  }
  return s;
}
const COALITION = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Plains', 'Plains', 'Plains', 'Savannah Lions', 'Coral Merfolk', 'Grizzly Bears', 'Hill Giant'];

describe('the computer counters a spell that wins the game', () => {
  it('Approach of the Second Sun: the first cast resolves, the second is countered', () => {
    let s = sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield: lands(14, 'Plains'), hand: ['Approach of the Second Sun', 'Approach of the Second Sun'] }, p2: COUNTER } as never);
    s = castAll(s, 'Approach of the Second Sun');
    expect(countered(s, 'Approach of the Second Sun')).toBe(false);
    expect(zone(s, 'Counterspell')).toBe('hand');
    s = castAll(s, 'Approach of the Second Sun');
    expect(countered(s, 'Approach of the Second Sun')).toBe(true);
    expect(s.result).toBeFalsy();
  });
  it('Coalition Victory with every basic land type and every color: countered', () => {
    let s = sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield: [...COALITION, 'Vampire Bats'], hand: ['Coalition Victory'] }, p2: COUNTER } as never);
    s = castAll(s, 'Coalition Victory');
    expect(countered(s, 'Coalition Victory')).toBe(true);
    expect(s.result).toBeFalsy();
  });
  it('Coalition Victory without a black creature: let through (it does nothing), Counterspell kept', () => {
    let s = sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield: COALITION, hand: ['Coalition Victory'] }, p2: COUNTER } as never);
    s = castAll(s, 'Coalition Victory');
    expect(countered(s, 'Coalition Victory')).toBe(false);
    expect(zone(s, 'Counterspell')).toBe('hand');
    expect(s.result).toBeFalsy();
  });
  it("Thassa's Oracle with two cards left in the library: countered", () => {
    let s = sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield: lands(2), hand: ["Thassa's Oracle"] }, p2: COUNTER } as never);
    s = lib(s, 'p1', 2);
    s = castAll(s, "Thassa's Oracle");
    expect(countered(s, "Thassa's Oracle")).toBe(true);
    expect(s.result).toBeFalsy();
  });
  it("Thassa's Oracle with a full library: let through, Counterspell kept", () => {
    let s = sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield: lands(2), hand: ["Thassa's Oracle"] }, p2: COUNTER } as never);
    s = castAll(s, "Thassa's Oracle");
    expect(countered(s, "Thassa's Oracle")).toBe(false);
    expect(zone(s, 'Counterspell')).toBe('hand');
  });
});

describe('the computer removes the permanent about to win', () => {
  const maniac = (library: number): S => {
    const s = sc({ turn: { active: 'p2', step: 'main1' }, p1: { battlefield: ['Laboratory Maniac', 'Serra Angel'] }, p2: { battlefield: lands(3, 'Swamp'), hand: ['Murder'], library: lands(5, 'Swamp') } } as never);
    return lib(s, 'p1', library);
  };
  it('Laboratory Maniac with an empty library: Murder on the Maniac, and Alice loses at her draw', () => {
    const s = run(maniac(0), 3);
    expect(zone(s, 'Laboratory Maniac')).toBe('graveyard');
    expect(s.result?.winner).toBe('p2');
  });
  it('Laboratory Maniac with cards left: Murder on Serra Angel as before', () => {
    const s = run(maniac(5), 2);
    expect(zone(s, 'Serra Angel')).toBe('graveyard');
    expect(zone(s, 'Laboratory Maniac')).toBe('battlefield');
  });
});
