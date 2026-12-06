/**
 * Round edh-k-1007 (Commander group E, worker P6): the new readings played through the engine with synthetic cards (invented names, design 6.10), each test named after the rule it checks,
 * with its negative case. CR cites from memory, unverified.
 *
 *   CR 402.3, 601.2a, 608.2g, 118.9 "Look at target opponent's hand and you may cast a spell from their hand without paying its mana cost." (Kuroki, Thief of Talents)
 *   CR 118.12, 118.12a, 608.2c, 121.1  "When this creature enters, sacrifice it unless you sacrifice two creatures, pay 3 life, and have target opponent draw two cards." (Tresserhorn's Lord, Returned)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer, card, cast, drive, find, full, lifeOf, named, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';

const LORD = card('Test Pit Lord', 'Creature — Zombie Noble', 'When this creature enters, sacrifice it unless you sacrifice two creatures, pay 3 life, and have target opponent draw two cards.', '{0}', ['4', '4']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const SNOOP = card('Test Snoop', 'Sorcery', "Target opponent may draw two cards. If they do, look at that player's hand and you may cast a spell from their hand without paying its mana cost. If they don't, you draw a card.", '{0}');
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', '{R}');
const DEFS = [LORD, BEAR, SNOOP, BOLT];

const handSize = (s: GameState, p: 'p1' | 'p2'): number => s.zones.hand[p]!.length;
const setup = (bears: number): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Pit Lord'], battlefield: Array(bears).fill('Test Bear') }, p2: { library: ['Test Bear', 'Test Bear', 'Test Bear'] } });
const run = (s0: GameState, yes: boolean, objects: ObjectId[][] = []): GameState => {
  const s = cast(s0, 'Test Pit Lord');
  return resolveAll(s, { yes: [yes], targets: [[{ kind: 'player', id: 'p2' }]], objects });
};

describe('"sacrifice it unless you [cost], and have target opponent draw two cards" (CR 118.12, 608.2c, 121.1)', () => {
  it('the synthetic card is automated', () => expect(full(LORD)).toBe(true));
  it('paid in full: two creatures sacrificed, 3 life paid, the opponent draws two, the Lord stays', () => {
    const s0 = setup(2);
    const before = handSize(s0, 'p2');
    const s = run(s0, true, [named(s0, 'Test Bear')]);
    expect(named(s, 'Test Pit Lord')).toHaveLength(1);
    expect(named(s, 'Test Bear')).toHaveLength(0);
    expect(lifeOf(s, 'p1')).toBe(17);
    expect(handSize(s, 'p2')).toBe(before + 2);
  });
  it('negative: not paid, the Lord is sacrificed and nothing else happens (no draw, no life lost, the creatures stay)', () => {
    const s0 = setup(2);
    const before = handSize(s0, 'p2');
    const s = run(s0, false);
    expect(named(s, 'Test Pit Lord')).toHaveLength(0);
    expect(named(s, 'Test Bear')).toHaveLength(2);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(handSize(s, 'p2')).toBe(before);
  });
  it('CR 118.3: the Lord itself is a creature that may be sacrificed to the cost: with one other creature the cost is payable (both sacrificed), the opponent draws', () => {
    const s0 = setup(1);
    const before = handSize(s0, 'p2');
    const s = run(s0, true);
    expect(named(s, 'Test Pit Lord')).toHaveLength(0);
    expect(named(s, 'Test Bear')).toHaveLength(0);
    expect(lifeOf(s, 'p1')).toBe(17);
    expect(handSize(s, 'p2')).toBe(before + 2);
  });
  it('negative (CR 118.3): the Lord is the only creature, the cost cannot be paid: the Lord is sacrificed, no life is paid and the opponent draws nothing', () => {
    const s0 = setup(0);
    const before = handSize(s0, 'p2');
    const s = run(s0, true);
    expect(named(s, 'Test Pit Lord')).toHaveLength(0);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(handSize(s, 'p2')).toBe(before);
  });
});

describe('"look at that player\'s hand and you may cast a spell from their hand without paying its mana cost" (CR 402.3, 601.2a, 608.2g, 118.9)', () => {
  const play = (hand: string[], answers: boolean[]): GameState => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Snoop'] }, p2: { hand, library: ['Test Bear', 'Test Bear', 'Test Bear'] } });
    const bolt = s0.zones.hand.p2!.filter((id) => s0.objects[id]!.defId === 'Test Bolt');
    return resolveAll(cast(s0, 'Test Snoop', { targets: [[{ kind: 'player', id: 'p2' }]] }), { yes: answers, objects: [bolt], targets: [[{ kind: 'player', id: 'p2' }]] });
  };
  it('the synthetic card is automated', () => expect(full(SNOOP)).toBe(true));
  it('the opponent draws, then you cast their Bolt for free: it resolves under your control, aimed at their face, and goes to its owner\'s graveyard', () => {
    const s = play(['Test Bolt', 'Plains'], [true, true]);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(s.zones.hand.p2!.map((id) => s.objects[id]!.defId)).toContain('Plains');
    expect(s.zones.hand.p2!.map((id) => s.objects[id]!.defId)).not.toContain('Test Bolt');
    expect(s.zones.graveyard.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bolt');
    expect(s.zones.hand.p2!).toHaveLength(2 + 2 - 1);
  });
  it('negative (CR 608.2d): the opponent declines to draw, so you neither look nor cast; you draw instead', () => {
    const s = play(['Test Bolt', 'Plains'], [false]);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.zones.hand.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bolt');
    expect(s.zones.hand.p1!).toHaveLength(1);
  });
  it('negative (CR 601.2a): a land in their hand is not a spell: the choice of the spell to cast offers the Bolt and never the Plains', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Snoop'] }, p2: { hand: ['Test Bolt', 'Plains'], library: ['Plains', 'Plains', 'Plains'] } });
    let s = drive(cast(s0, 'Test Snoop', { targets: [[{ kind: 'player', id: 'p2' }]] }), { targets: [[{ kind: 'player', id: 'p2' }]] });
    s = passBoth(s);
    s = answer(s, { kind: 'yesNo', yes: true });
    const options = (s.pending as { kind: string; options?: ObjectId[] } | null)?.options ?? [];
    const names = options.map((id) => s.objects[id]!.defId);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(names).toEqual(['Test Bolt']);
  });
});
