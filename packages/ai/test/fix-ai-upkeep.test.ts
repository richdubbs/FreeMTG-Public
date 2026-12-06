/**
 * The computer and payments at its upkeep: a Pact's delayed "pay ... If you don't, you lose the game" (CR 603.7, 104.3e), cumulative upkeep of mana
 * (CR 702.24a), and the land it sacrifices to Glacial Chasm.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { makeCtx } from '../src/context';
import { loansDue } from '../src/own';
const ctxFor = (v: ReturnType<typeof viewFor>) => makeCtx(v, { ...v.pending!, player: 'p2' } as never, 'seed');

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


const casts = (s: GameState, name: string): number => logs(s).filter((t) => t.includes(`casts ${name}`)).length;
const onField = (s: GameState, name: string, owner = 'p2'): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]?.name === name && s.objects[id]!.controller === owner);

describe('fix-ai-upkeep: delayed "pay or lose the game" (the Pacts) and upkeep payments', () => {
  it('Slaughter Pact: no source of {B} among its permanents, so the computer does not cast it (CR 603.7, 104.3e)', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Slaughter Pact'], battlefield: ['Forest', 'Mountain', 'Island', 'Island'] } });
    s = run(s, 3);
    expect(casts(s, 'Slaughter Pact')).toBe(0);
    expect(s.result ?? null).toBeNull();
  });
  it('Slaughter Pact: three Swamps pay {2}{B} next upkeep, so it is cast, and paid at the upkeep', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Slaughter Pact'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s = run(s, 3);
    expect(casts(s, 'Slaughter Pact')).toBe(1);
    expect(zone(s, 'Hill Giant')).toBe('graveyard');
    expect(s.result ?? null).toBeNull();
  });
  it('Slaughter Pact twice: three Swamps pay one {2}{B} next upkeep, not two, so only one is cast on a turn; the other once the first is paid', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { hand: ['Slaughter Pact', 'Slaughter Pact'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s = run(s, 1);
    expect(casts(s, 'Slaughter Pact')).toBe(1);
    s = run(s, 5);
    expect(casts(s, 'Slaughter Pact')).toBe(2);
    expect(s.result ?? null).toBeNull();
  });
  it('Pact of Negation: with two Islands it can not pay {3}{U}{U} next upkeep, so it does not counter', () => {
    let s = sc({ p2: { hand: ['Pact of Negation'], battlefield: ['Island', 'Island'] }, p1: { hand: ['Hill Giant'], battlefield: lands(4, 'Mountain') } });
    s = cast(s, 'Hill Giant');
    s = run(s, 3);
    expect(casts(s, 'Pact of Negation')).toBe(0);
    expect(s.result ?? null).toBeNull();
  });
  it('a Pact due this upkeep comes first: Mystic Remora\'s cumulative upkeep is let go when paying it leaves too little for the Pact', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Slaughter Pact'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Mystic Remora'] } });
    s = run(s, 3);
    expect(casts(s, 'Slaughter Pact')).toBe(1);
    expect(s.result ?? null).toBeNull();
    expect(zone(s, 'Mystic Remora')).toBe('graveyard');
  });
  it('a Pact paid only at the next upkeep does not hold back this turn\'s mana: an optional payment the same turn is still made', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Slaughter Pact'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    s = run(s, 1, (x) => casts(x, 'Slaughter Pact') === 1 && x.zones.stack.length === 0);
    const v = viewFor(s, 'p2');
    const pending = s.zones.stack.length === 0 && s.delayedTriggers.some((r) => r.controller === 'p2');
    expect(pending).toBe(true);
    expect(loansDue(ctxFor(v), undefined, false)).toEqual([]);
    expect(loansDue(ctxFor(v))?.length).toBe(1);
  });
  it('Mystic Remora: a cumulative upkeep of {1} is paid, one of {5} is not (CR 702.24a)', () => {
    let s = sc({ p2: { battlefield: [...lands(6), { name: 'Mystic Remora', counters: { age: 0 } }] } });
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step !== 'upkeep' && x.turn.step !== 'untap');
    expect(zone(s, 'Mystic Remora')).toBe('battlefield');
    let t = sc({ p2: { battlefield: [...lands(6), { name: 'Mystic Remora', counters: { age: 4 } }] } });
    t = run(t, 2, (x) => x.turn.number === 2 && x.turn.step !== 'upkeep' && x.turn.step !== 'untap');
    expect(zone(t, 'Mystic Remora')).toBe('graveyard');
  });
  it('Simic Growth Chamber with no land on the battlefield is not the land played: it would return itself; a basic is played, then the Chamber returns it', () => {
    let s = sc({ p2: { hand: ['Simic Growth Chamber', 'Island'], battlefield: [] } });
    s = run(s, 2);
    if (process.env.DBGC) console.log(logs(s).filter((x) => /Bob/.test(x)).join('\n'));
    expect(logs(s)).toContain('Bob plays Island.');
    expect(onField(s, 'Island')).toHaveLength(1);
    let t = sc({ p2: { hand: ['Simic Growth Chamber'], battlefield: ['Forest'] } });
    t = run(t, 2);
    if (process.env.DBGC) console.log(logs(t).filter((x) => /Bob|Chamber/.test(x)).join('\n'));
    expect(onField(t, 'Simic Growth Chamber')).toHaveLength(1);
    expect(zone(t, 'Forest')).toBe('hand');
  });
  it('a cumulative upkeep of life that can\'t be paid says the whole cost and the player\'s life, naming the payer (CR 119.4, 702.24a)', () => {
    let s = sc({ p2: { battlefield: ['Island', { name: 'Glacial Chasm', counters: { age: 1 } }] } });
    s.players[1]!.life = 2;
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step !== 'upkeep' && x.turn.step !== 'untap');
    expect(logs(s).find((t) => /can't pay/.test(t))).toBe("Bob can't pay 4 life with only 2 life.");
    expect(zone(s, 'Glacial Chasm')).toBe('graveyard');
  });
  it('Glacial Chasm: the land sacrificed as it enters is not the one that makes two mana (Dimir Aqueduct)', () => {
    let s = sc({ p2: { hand: ['Glacial Chasm'], library: lands(5, 'Glacial Chasm'), battlefield: ['Dimir Aqueduct', 'Swamp'] } });
    s.zones.library.p2 = s.zones.library.p2!.filter((id) => s.objects[id]!.defId !== 'Plains'); // its draw is another Chasm, so a Chasm is its land
    s = run(s, 2);
    if (process.env.DBGC) console.log(logs(s).join('\n'));
    expect(logs(s)).toContain('Bob plays Glacial Chasm.');
    expect(logs(s)).toContain('The ability of Glacial Chasm resolves: Bob sacrifices Swamp.');
    expect(onField(s, 'Glacial Chasm')).toHaveLength(1);
    expect(onField(s, 'Dimir Aqueduct')).toHaveLength(1);
  });
});
