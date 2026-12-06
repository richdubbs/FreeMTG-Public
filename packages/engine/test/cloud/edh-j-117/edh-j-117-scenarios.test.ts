/**
 * Round edh-j-117 (code edhj117): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 107.14, 118.12, 608.2d, 406.3, 611.2a   "You get {E}{E}{E}, then you may pay any amount of {E}. Each player may exile their hand and draw a number of cards equal to the amount of {E} paid this way.
 *                                               If seven or more {E} was paid this way, you may play cards you own exiled this way until the end of your next turn." (Wheel of Potential)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { advanceTo, scenario } from '../../m3/scenario';
import { act, card, cast, drive, find, full, resolveAll } from '../r4-cost/support';

const WHEEL = card('Test Wheel Energy', 'Sorcery', 'You get {E}{E}{E}, then you may pay any amount of {E}. Each player may exile their hand and draw a number of cards equal to the amount of {E} paid this way. If seven or more {E} was paid this way, you may play cards you own exiled this way until the end of your next turn.');
const A = card('Test Hand Card A', 'Instant', 'You gain 1 life.', '{0}');
const B = card('Test Hand Card B', 'Instant', 'You gain 1 life.', '{0}');
const C = card('Test Hand Card C', 'Instant', 'You gain 1 life.', '{0}');
const D = card('Test Hand Card D', 'Instant', 'You gain 1 life.', '{0}');
const DEFS = [WHEEL, A, B, C, D];
const energyOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.counters.energy ?? 0;
const zoneOf = (s: GameState, p: string, z: 'hand' | 'exile' | 'graveyard' | 'library'): number => (z === 'exile' ? s.zones.exile.filter((id) => s.objects[id]!.owner === p).length : s.zones[z][p]!.length);

describe('CR 107.14, 118.12, 608.2d: "...you may pay any amount of {E}. Each player may exile their hand and draw a number of cards equal to the amount of {E} paid this way." (Wheel of Potential)', () => {
  it('is automated', () => expect(full(WHEEL)).toBe(true));
  /** p1 casts the wheel with `start` extra energy, paying `n`; each player then answers `yes`. */
  const run = (n: number, yes: boolean, extra = 0): GameState => {
    let s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Wheel Energy', 'Test Hand Card A'], library: Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? 'Test Hand Card C' : 'Test Hand Card D')) }, p2: { hand: ['Test Hand Card A', 'Test Hand Card B'], library: Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? 'Test Hand Card D' : 'Test Hand Card C')) } });
    s0.players.find((x) => x.id === 'p1')!.counters = { energy: extra };
    return resolveAll(cast(s0, 'Test Wheel Energy', { x: [n], yes: [yes, yes, yes] }), { x: [n], yes: [yes, yes, yes] });
  };
  it('paying 2 of the 3 energy: each player who exiles their hand draws 2 cards, and the 2 energy are spent', () => {
    const s = run(2, true);
    expect(energyOf(s, 'p1')).toBe(1);
    expect(zoneOf(s, 'p1', 'hand')).toBe(2); // the wheel itself left the hand when cast; its one other card is exiled
    expect(zoneOf(s, 'p2', 'hand')).toBe(2);
    expect(zoneOf(s, 'p1', 'exile')).toBe(1);
    expect(zoneOf(s, 'p2', 'exile')).toBe(2);
  });
  it('negative: answering no keeps the hand and draws nothing', () => {
    const s = run(2, false);
    expect(zoneOf(s, 'p1', 'hand')).toBe(1);
    expect(zoneOf(s, 'p2', 'hand')).toBe(2);
    expect(zoneOf(s, 'p1', 'exile')).toBe(0);
  });
  it('negative: paying no energy draws no cards (an exiled hand stays exiled)', () => {
    const s = run(0, true);
    expect(zoneOf(s, 'p1', 'hand')).toBe(0);
    expect(zoneOf(s, 'p2', 'hand')).toBe(0);
  });
  const castExiled = (s: GameState, name: string, owner: string): GameState => drive(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'exile', owner) } as never), {});
  it('CR 611.2a, 406.3: with seven or more energy paid you may cast a card you own that was exiled this way, but not a card another player owns', () => {
    const s = run(7, true, 4);
    expect(energyOf(s, 'p1')).toBe(0);
    const mine = find(s, 'Test Hand Card A', 'exile', 'p1');
    expect(() => castExiled(s, 'Test Hand Card B', 'p2')).toThrow();
    const after = resolveAll(castExiled(s, 'Test Hand Card A', 'p1'));
    expect(after.zones.exile.includes(mine)).toBe(false);
  });
  it('negative: with only six energy paid the cards stay in exile and cannot be cast', () => {
    const s = run(6, true, 3);
    expect(energyOf(s, 'p1')).toBe(0);
    expect(() => castExiled(s, 'Test Hand Card A', 'p1')).toThrow();
  });
});

// ---- Smoke Spirits' Aid: "For each of up to X target creatures, create a red Aura enchantment token ... attached to that creature. Those tokens have enchant creature and ..." ----------------------
const AID = card("Test Smoke Aid", 'Sorcery', 'For each of up to X target creatures, create a red Aura enchantment token named Test Blessing attached to that creature. Those tokens have enchant creature and "When enchanted creature dies, it deals 1 damage to its controller and you create a Treasure token."', '{X}{W}');
const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.', '{0}');
const BEAR = card('Test Bear Cub', 'Creature — Bear', '', '{0}', ['2', '2']);
const OX = card('Test Ox Calf', 'Creature — Ox', '', '{0}', ['3', '3']);
const AIDDEFS = [AID, DOOM, BEAR, OX];
const bfOf = (s: GameState, name: string, p?: string): string[] => s.zones.battlefield.filter((id) => (s.objects[id]!.defId === name || s.objects[id]!.defId.startsWith(`token:${name}`)) && (p === undefined || s.objects[id]!.controller === p)) as string[];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe("CR 303.7, 111.1, 608.2c, 700.4: Smoke Spirits' Aid", () => {
  it('is automated', () => expect(full(AID)).toBe(true));
  const start = (x: number, pick: string[]): { s: GameState; bear: string; ox: string } => {
    const s0 = scenario([], { defs: AIDDEFS, p1: { hand: ['Test Smoke Aid', 'Test Doom'], battlefield: ['Test Bear Cub', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Ox Calf'] } });
    const bear = bfOf(s0, 'Test Bear Cub')[0]!;
    const ox = bfOf(s0, 'Test Ox Calf')[0]!;
    const targets = pick.map((n) => ({ kind: 'object' as const, id: n === 'bear' ? bear : ox }));
    return { s: resolveAll(cast(s0, 'Test Smoke Aid', { x: [x], targets: [targets] }), {}), bear, ox };
  };
  const auras = (s: GameState): string[] => bfOf(s, 'Test Blessing');
  const kill = (s: GameState, id: string): GameState => resolveAll(cast(s, 'Test Doom', { targets: [[{ kind: 'object', id }]] }), {});
  it('X = 2 with two targets makes two Aura tokens, one attached to each chosen creature', () => {
    const { s, bear, ox } = start(2, ['bear', 'ox']);
    expect(auras(s).length).toBe(2);
    expect(auras(s).map((a) => s.objects[a]!.attachedTo).sort()).toEqual([bear, ox].sort());
  });
  it('negative: X = 2 but one target chosen (up to X) makes only one Aura token; none of the other creature', () => {
    const { s, bear, ox } = start(2, ['bear']);
    expect(auras(s).length).toBe(1);
    expect(s.objects[auras(s)[0]!]!.attachedTo).toBe(bear);
    expect(ox).toBeDefined();
  });
  it("when the enchanted creature of an opponent dies it deals 1 damage to its controller and you (the token's controller) create a Treasure token", () => {
    const { s, ox } = start(2, ['bear', 'ox']);
    const l2 = lifeOf(s, 'p2');
    const after = kill(s, ox);
    expect(lifeOf(after, 'p2')).toBe(l2 - 1);
    expect(bfOf(after, 'Treasure', 'p1').length).toBe(1);
    expect(bfOf(after, 'Treasure', 'p2').length).toBe(0);
  });
  it('negative: a creature without the Aura dying does nothing (no damage, no Treasure)', () => {
    const { s, ox } = start(1, ['bear']);
    const l2 = lifeOf(s, 'p2');
    const after = kill(s, ox);
    expect(lifeOf(after, 'p2')).toBe(l2);
    expect(bfOf(after, 'Treasure').length).toBe(0);
  });
});
