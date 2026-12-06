/**
 * Leftovers from the whole-game check (6-41), seen again in small games:
 *  - hard removal and Pacifism are not spent on a small creature that does nothing more on the battlefield (a 1/1 with only an enters or dies trigger,
 *    a mana creature once its controller has five lands; CR 603.6a, 603.10a, 605.1a);
 *  - the optional "discard a card, then draw a card" is declined when every card in hand will be used (CR 608.2d, 701.9a);
 *  - winning burn waits while the opponent holds cards and untapped blue mana, and is fired at their end step (CR 701.6a, 502.3).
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
describe('full computer games, second pass (6-79)', () => {
  it("Swords to Plowshares is kept when the opponent's only creature is Stitcher's Supplier", () => {
    let s = sc({ p1: { battlefield: ["Stitcher's Supplier", ...lands(6, 'Forest')] }, p2: { hand: ['Swords to Plowshares'], library: lands(10, 'Plains'), battlefield: lands(3, 'Plains') } });
    s = run(s, 4);
    expect(handOf(s, 'p2')).toContain('Swords to Plowshares');
  });
  it('Doom Blade is kept against Thraben Inspector', () => {
    let s = sc({ p1: { battlefield: ['Thraben Inspector', ...lands(6, 'Forest')] }, p2: { hand: ['Doom Blade'], library: lands(10, 'Swamp'), battlefield: lands(3, 'Swamp') } });
    s = run(s, 4);
    expect(handOf(s, 'p2')).toContain('Doom Blade');
  });
  it("Pacifism is kept against Stitcher's Supplier", () => {
    let s = sc({ p1: { battlefield: ["Stitcher's Supplier", ...lands(6, 'Forest')] }, p2: { hand: ['Pacifism'], library: lands(10, 'Plains'), battlefield: lands(3, 'Plains') } });
    s = run(s, 4);
    expect(handOf(s, 'p2')).toContain('Pacifism');
  });
  it('Swords to Plowshares is kept against an Elvish Mystic when the opponent has six lands', () => {
    let s = sc({ p1: { battlefield: ['Elvish Mystic', ...lands(6, 'Forest')] }, p2: { hand: ['Swords to Plowshares'], library: lands(10, 'Plains'), battlefield: lands(3, 'Plains') } });
    s = run(s, 4);
    expect(handOf(s, 'p2')).toContain('Swords to Plowshares');
  });
  it('Doom Blade still kills an early Llanowar Elves (two lands)', () => {
    let s = sc({ p1: { battlefield: ['Llanowar Elves', ...lands(2, 'Forest')] }, p2: { hand: ['Doom Blade'], library: lands(10, 'Swamp'), battlefield: lands(3, 'Swamp') } });
    s = run(s, 4);
    expect(zone(s, 'Llanowar Elves')).toBe('graveyard');
  });
  it('Swords to Plowshares still exiles Grizzly Bears, and goes on the Bears rather than the Inspector', () => {
    let s = sc({ p1: { battlefield: ['Thraben Inspector', 'Grizzly Bears', ...lands(6, 'Forest')] }, p2: { hand: ['Swords to Plowshares'], library: lands(10, 'Plains'), battlefield: lands(3, 'Plains') } });
    s = run(s, 4);
    expect(zone(s, 'Grizzly Bears')).toBe('exile');
    expect(zone(s, 'Thraben Inspector')).toBe('battlefield');
  });
  it("Keldon Raider: the computer keeps its Lightning Bolt instead of discarding it to draw", () => {
    let s = sc({ p2: { hand: ['Keldon Raider', 'Lightning Bolt'], library: lands(10, 'Mountain'), battlefield: lands(4, 'Mountain') } });
    s = run(s, 2);
    expect(zone(s, 'Keldon Raider')).toBe('battlefield');
    expect(handOf(s, 'p2')).toEqual(['Lightning Bolt']);
  });
  it('Keldon Raider: the computer still discards a land it does not need', () => {
    let s = sc({ p2: { hand: ['Keldon Raider', 'Mountain', 'Mountain'], library: ['Lightning Bolt', ...lands(10, 'Mountain')], battlefield: lands(5, 'Mountain') } });
    s = run(s, 2);
    expect(zone(s, 'Keldon Raider')).toBe('battlefield');
    expect(handOf(s, 'p2')).toContain('Lightning Bolt');
  });
  it("winning Shock waits through the computer's own turn while the opponent holds cards and two open Islands, then fires at their end step", () => {
    let s = sc({ p1: { hand: ['Counterspell'], library: lands(10, 'Island'), battlefield: lands(4, 'Island') }, p2: { hand: ['Shock'], library: lands(10, 'Mountain'), battlefield: lands(3, 'Mountain') } });
    s = run(s, 1);
    expect(handOf(s, 'p2')).toContain('Shock');
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(lifeOf(s, 'p1')).toBe(2);
    expect(handOf(s, 'p2')).toContain('Shock');
    s = run(s, 3);
    expect(lifeOf(s, 'p1')).toBe(0);
  });
  it('winning Shock is cast on the computer\'s own turn when the opponent has no blue mana', () => {
    let s = sc({ p1: { hand: ['Grizzly Bears'], library: lands(10, 'Forest'), battlefield: lands(4, 'Forest') }, p2: { hand: ['Shock'], library: lands(10, 'Mountain'), battlefield: lands(3, 'Mountain') } });
    s = run(s, 1);
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(lifeOf(s, 'p1')).toBe(0);
  });
});

describe('Pacifism and creatures with activated abilities (6-79 new games)', () => {
  it('Pacifism is kept when the only target is Prodigal Pyromancer, which still pings under it', () => {
    let s = sc({ p1: { battlefield: ['Prodigal Pyromancer', ...lands(6, 'Mountain')] }, p2: { hand: ['Pacifism'], library: lands(10, 'Plains'), battlefield: lands(3, 'Plains') } });
    s = run(s, 4);
    expect(handOf(s, 'p2')).toContain('Pacifism');
  });
  it('Arrest, which also stops its ability, still goes on Prodigal Pyromancer', () => {
    let s = sc({ p1: { battlefield: ['Prodigal Pyromancer', ...lands(6, 'Mountain')] }, p2: { hand: ['Arrest'], library: lands(10, 'Plains'), battlefield: lands(3, 'Plains') } });
    s = run(s, 4);
    expect(zone(s, 'Arrest')).toBe('battlefield');
  });
});
