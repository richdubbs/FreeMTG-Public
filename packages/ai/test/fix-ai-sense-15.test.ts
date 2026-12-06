/**
 * The computer's choice of how to cast and what to keep:
 *  - evoke (CR 702.74a): Mulldrifter is cast for its mana cost when that is payable, evoked only when it is not;
 *  - an alternative cost of life instead of mana (CR 118.9, 119.4): Snuff Out's 4 life is not paid when that is half the computer's life or more;
 *  - hand size (CR 402.2, 514.1): a counterspell the computer would discard at its next cleanup is cast on a lesser spell rather than kept.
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
const evoked = (s: GameState): number => logs(s).filter((t) => /casts Mulldrifter with evoke/.test(t)).length;

const SHOCK_BOB = { chooseTargets: () => ({ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }) };

describe('fix-ai-sense-15', () => {
  it('Mulldrifter: with five lands the computer hard casts it and keeps the 2/2 flyer', () => {
    let s = sc({ p2: { hand: ['Mulldrifter'], battlefield: lands(5) } });
    s = run(s, 2);
    expect(evoked(s)).toBe(0);
    expect(zone(s, 'Mulldrifter')).toBe('battlefield');
  });
  it('Mulldrifter: with eleven lands both copies are hard cast, none evoked', () => {
    let s = sc({ p2: { hand: ['Mulldrifter', 'Mulldrifter'], battlefield: lands(11) } });
    s = run(s, 2);
    expect(evoked(s)).toBe(0);
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Mulldrifter' && o.zone === 'battlefield')).toHaveLength(2);
  });
  it('Mulldrifter: with three lands the computer still evokes it for the two cards', () => {
    let s = sc({ p2: { hand: ['Mulldrifter'], battlefield: lands(3) } });
    s = run(s, 2);
    expect(evoked(s)).toBe(1);
    expect(zone(s, 'Mulldrifter')).toBe('graveyard');
  });

  it('Snuff Out: at 8 life the computer does not pay 4 life to kill a Raging Goblin', () => {
    let s = sc({ p1: { battlefield: ['Raging Goblin', 'Mountain'] }, p2: { hand: ['Snuff Out'], battlefield: ['Swamp', 'Island', 'Island'] } });
    s.players[1]!.life = 8;
    s = run(s, 1);
    expect(lifeOf(s, 'p2')).toBe(8);
    expect(zone(s, 'Raging Goblin')).toBe('battlefield');
  });
  it('Snuff Out: at 20 life the computer still pays 4 life to kill a Serra Angel', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Plains'] }, p2: { hand: ['Snuff Out'], battlefield: ['Swamp', 'Island', 'Island'] } });
    s = run(s, 3);
    expect(zone(s, 'Serra Angel')).toBe('graveyard');
    expect(lifeOf(s, 'p2')).toBe(16);
  });
  it('Snuff Out: with {3}{B} open the computer pays the mana, not the life', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Plains'] }, p2: { hand: ['Snuff Out'], battlefield: ['Swamp', 'Island', 'Island', 'Island'] } });
    s = run(s, 3);
    expect(zone(s, 'Serra Angel')).toBe('graveyard');
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it('Counterspell: with more cards than it can keep, the computer counters a Shock instead of discarding a Counterspell later', () => {
    let s = sc({ p1: { hand: ['Shock'], battlefield: ['Mountain'] }, p2: { hand: Array(8).fill('Counterspell') as string[], battlefield: lands(8) } });
    s = cast(s, 'Shock', SHOCK_BOB);
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Shock') !== 'stack');
    expect(logs(s).some((t) => /Shock is countered/.test(t))).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Counterspell: with a hand it can keep, the computer lets the Shock resolve and keeps its counters', () => {
    let s = sc({ p1: { hand: ['Shock'], battlefield: ['Mountain'] }, p2: { hand: ['Counterspell', 'Counterspell', 'Counterspell'], battlefield: lands(8) } });
    s = cast(s, 'Shock', SHOCK_BOB);
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Shock') !== 'stack');
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(handOf(s, 'p2').filter((n) => n === 'Counterspell')).toHaveLength(3);
  });
  it('Counterspell: seven cards on the opponent turn, the others creatures it will cast, the computer keeps its one counter for a better spell', () => {
    let s = sc({ p1: { hand: ['Shock'], battlefield: ['Mountain'] }, p2: { hand: ['Counterspell', ...(Array(6).fill('Air Elemental') as string[])], battlefield: lands(8) } });
    s = cast(s, 'Shock', SHOCK_BOB);
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Shock') !== 'stack');
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(handOf(s, 'p2')).toContain('Counterspell');
  });
});
