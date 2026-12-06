/**
 * Commander round edh-g-2 (group B, part 2; code edhg2): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 116.2d, 602.5, 508.1c, 509.1b   "Enchanted creature can't attack or block, and its activated abilities can't be activated. That creature's controller may sacrifice a permanent of their choice
 *                                       for that player to ignore this effect until end of turn." (Volrath's Curse) and "Its controller may exile three cards from their graveyard for that player
 *                                       to ignore this effect until end of turn." (Lost in Thought)
 */
import { describe, expect, it } from 'vitest';
import { act, advanceTo, card, cast, drive, find, full, legal, lifeOf, named, obj, resolveAll, scenario } from '../r4-cost/support';
import type { GameState } from '../../../src/index';

const ignoreActions = (s: GameState, p: string) => legal(s, p, 'special').filter((a) => (a.action as { kind?: string }).kind === 'ignoreEffect');

const CURSE = card('Test Curse', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature can\'t attack or block, and its activated abilities can\'t be activated. That creature\'s controller may sacrifice a permanent of their choice for that player to ignore this effect until end of turn.');
const THOUGHT = card('Test Thought', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature can\'t attack or block, and its activated abilities can\'t be activated. Its controller may exile three cards from their graveyard for that player to ignore this effect until end of turn.');
const HOST = card('Test Host', 'Creature — Elf', '{0}: Draw a card.', '{1}', ['2', '2']);
const defs = [CURSE, THOUGHT, HOST];

/** p1 casts `aura` on `host` (p1's creature, or p2's when `theirs`). */
function enchanted(aura: string, theirs = false, extra: { p1gy?: string[]; p2gy?: string[] } = {}): GameState {
  const s0 = scenario([], { defs, p1: { hand: [aura], battlefield: theirs ? ['Plains', 'Plains'] : ['Test Host', 'Plains', 'Plains'], graveyard: extra.p1gy ?? [] }, p2: { battlefield: theirs ? ['Test Host', 'Plains', 'Plains'] : ['Plains'], graveyard: extra.p2gy ?? [] } });
  const host = find(s0, 'Test Host', 'battlefield');
  return resolveAll(cast(s0, aura, { targets: [[obj(host)]] }));
}
const canAttack = (s: GameState, turn: number): boolean => advanceTo(s, turn, 'declareAttackers').pending?.kind === 'declareAttackers';
const canActivate = (s: GameState, p: string): boolean => legal(s, p, 'activate').some((a) => a.label.includes('Draw a card'));

describe('CR 116.2d, 602.5, 508.1c, 509.1b: Volrath\'s Curse ("That creature\'s controller may sacrifice a permanent of their choice for that player to ignore this effect until end of turn")', () => {
  it('is full', () => expect(full(CURSE)).toBe(true));
  it('the enchanted creature cannot attack and its abilities cannot be activated; an unenchanted one can', () => {
    const s = enchanted('Test Curse');
    expect(canActivate(s, 'p1')).toBe(false);
    expect(canAttack(s, 1)).toBe(false);
    const plain = scenario([], { defs, p1: { battlefield: ['Test Host'] } });
    expect(canActivate(plain, 'p1')).toBe(true);
  });
  it('its controller is offered the special action; paying (a sacrifice of a permanent of their choice) lifts the ban for the rest of the turn', () => {
    const s0 = enchanted('Test Curse');
    const acts = ignoreActions(s0, 'p1');
    expect(acts.length).toBe(1);
    const lands = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Plains' && s0.objects[id]!.controller === 'p1');
    const s1 = drive(act(s0, acts[0]!.action), { objects: [[lands[0]!]] });
    expect(s1.zones.stack.length).toBe(0); // a special action: no stack (CR 116.1)
    expect(s1.zones.battlefield).not.toContain(lands[0]!); // sacrificed (CR 701.21a): a new object in the graveyard (CR 400.7)
    expect(s1.zones.graveyard.p1!.length).toBe(1);
    expect(s1.zones.battlefield.some((id) => s1.objects[id]!.defId === 'Test Host')).toBe(true);
    expect(canActivate(s1, 'p1')).toBe(true);
    expect(canAttack(s1, 1)).toBe(true);
    expect(ignoreActions(s1, 'p1')).toEqual([]); // already paid this turn
  });
  it('negative: the Aura\'s controller is not the enchanted creature\'s controller: only the creature\'s controller is offered the action, and only in their own priority', () => {
    const s0 = enchanted('Test Curse', true);
    expect(ignoreActions(s0, 'p1')).toEqual([]);
    const s2 = advanceTo(s0, 2, 'main1');
    expect(ignoreActions(s2, 'p1')).toEqual([]);
    expect(ignoreActions(s2, 'p2').length).toBe(1);
    expect(canActivate(s2, 'p2')).toBe(false);
    const lands = s2.zones.battlefield.filter((id) => s2.objects[id]!.defId === 'Plains' && s2.objects[id]!.controller === 'p2');
    const s3 = drive(act(s2, ignoreActions(s2, 'p2')[0]!.action), { objects: [[lands[0]!]] });
    expect(canActivate(s3, 'p2')).toBe(true);
    expect(s3.ignoredEffects?.map((x) => x.player)).toEqual(['p2']);
  });
  it('negative (CR 116.2d "until end of turn"): the payment does not last into the next turn', () => {
    const s0 = enchanted('Test Curse');
    const lands = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Plains' && s0.objects[id]!.controller === 'p1');
    const s1 = drive(act(s0, ignoreActions(s0, 'p1')[0]!.action), { objects: [[lands[0]!]] });
    const s3 = advanceTo(s1, 3, 'main1');
    expect(canActivate(s3, 'p1')).toBe(false);
    expect(ignoreActions(s3, 'p1').length).toBe(1);
  });
});

describe('CR 116.2d: Lost in Thought ("Its controller may exile three cards from their graveyard for that player to ignore this effect until end of turn")', () => {
  it('is full', () => expect(full(THOUGHT)).toBe(true));
  it('with fewer than three cards in their graveyard the controller is offered nothing; with three, paying exiles them and lifts the ban', () => {
    const none = enchanted('Test Thought', false, { p1gy: ['Plains', 'Plains'] });
    expect(ignoreActions(none, 'p1')).toEqual([]);
    expect(canActivate(none, 'p1')).toBe(false);
    const s0 = enchanted('Test Thought', false, { p1gy: ['Plains', 'Plains', 'Plains'] });
    const acts = ignoreActions(s0, 'p1');
    expect(acts.length).toBe(1);
    const s1 = drive(act(s0, acts[0]!.action));
    expect(s1.zones.graveyard.p1!.length).toBe(0);
    expect(canActivate(s1, 'p1')).toBe(true);
    expect(canAttack(s1, 1)).toBe(true);
  });
  it('negative: only their own graveyard counts (the Aura\'s controller\'s cards do not pay for the opponent), and the other player is never offered the action', () => {
    const s0 = enchanted('Test Thought', true, { p1gy: ['Plains', 'Plains', 'Plains'], p2gy: ['Plains'] });
    const s2 = advanceTo(s0, 2, 'main1');
    expect(ignoreActions(s2, 'p2')).toEqual([]); // p2's graveyard has one card
    expect(ignoreActions(s2, 'p1')).toEqual([]); // p1 does not control the creature
  });
});

describe('CR 701.6a, 707.10, 707.10c, 608.2c: Psychic Rebuttal ("Counter target instant or sorcery spell that targets you. If there are two or more instant and/or sorcery cards in your graveyard, you may copy the spell countered this way. You may choose new targets for the copy.")', () => {
  const REBUT = card('Test Rebuttal', 'Instant', 'Counter target instant or sorcery spell that targets you.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, you may copy the spell countered this way. You may choose new targets for the copy.', '{0}');
  const BOLT = card('Test Spark', 'Instant', '~ deals 2 damage to any target.', '{0}');
  const SIGHT = card('Test Sight', 'Instant', 'Draw a card.', '{0}');
  const dfs = [REBUT, BOLT, SIGHT];
  /** p1 casts Spark at themselves, then Rebuttal on it; `gy` instants already in their graveyard. */
  const board = (gy: string[]): GameState => {
    const s0 = scenario([], { defs: dfs, p1: { hand: ['Test Spark', 'Test Rebuttal'], graveyard: gy } });
    const s1 = cast(s0, 'Test Spark', { targets: [[{ kind: 'player', id: 'p1' }]] });
    const spark = s1.zones.stack.find((id) => s1.objects[id]!.defId === 'Test Spark')!;
    return cast(s1, 'Test Rebuttal', { targets: [[obj(spark)]] });
  };
  it('is full', () => expect(full(REBUT)).toBe(true));
  it('with another instant in the graveyard (the countered spell makes two) the copy is made, new targets chosen: the opponent takes the damage, the original is countered', () => {
    const s = resolveAll(board(['Test Sight']), { yes: [true, true], targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('the copy may keep its targets: the copy hits the original target', () => {
    const s = resolveAll(board(['Test Sight']), { yes: [true] });
    expect(lifeOf(s, 'p1')).toBe(18);
  });
  it('negative: "may": declining makes no copy', () => {
    const s = resolveAll(board(['Test Sight']), { yes: [false] });
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('negative (spell mastery): with no other instant or sorcery card in the graveyard there is only the countered spell: no copy', () => {
    const s = resolveAll(board([]), { yes: [true], targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('negative (ruling 2015-06-22): a spell that can\'t be countered is not countered, so no copy is made', () => {
    const FIRM = card('Test Firm', 'Instant', 'This spell can\'t be countered.\n~ deals 2 damage to any target.', '{0}');
    const s0 = scenario([], { defs: [...dfs, FIRM], p1: { hand: ['Test Firm', 'Test Rebuttal'], graveyard: ['Test Sight', 'Test Sight'] } });
    const s1 = cast(s0, 'Test Firm', { targets: [[{ kind: 'player', id: 'p1' }]] });
    const firm = s1.zones.stack.find((id) => s1.objects[id]!.defId === 'Test Firm')!;
    const s = resolveAll(cast(s1, 'Test Rebuttal', { targets: [[obj(firm)]] }), { yes: [true, true], targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('negative: a spell that does not target you is not a legal target', () => {
    const s0 = scenario([], { defs: dfs, p1: { hand: ['Test Spark', 'Test Rebuttal'], graveyard: ['Test Sight'] } });
    const s1 = cast(s0, 'Test Spark', { targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(() => cast(s1, 'Test Rebuttal', { targets: [[obj(s1.zones.stack[0]!)]] })).toThrow();
  });
});

describe('CR 607.2c, 603.10a, 700.4, 400.7: Diabolic Servitude ("When the creature put onto the battlefield with this enchantment dies, exile it and return this enchantment to its owner\'s hand." / "... leaves the battlefield, exile the creature put onto the battlefield with this enchantment.")', () => {
  const SERV = card('Test Servitude', 'Enchantment', 'When this enchantment enters, return target creature card from your graveyard to the battlefield.\nWhen the creature put onto the battlefield with this enchantment dies, exile it and return this enchantment to its owner\'s hand.\nWhen this enchantment leaves the battlefield, exile the creature put onto the battlefield with this enchantment.', '{0}');
  const DEAD = card('Test Corpse', 'Creature — Zombie', '', '{0}', ['2', '2']);
  const OTHER = card('Test Bystander', 'Creature — Bear', '', '{0}', ['2', '2']);
  const SPARK = card('Test Smite', 'Instant', '~ deals 5 damage to target creature.', '{0}');
  const NAIL = card('Test Banish', 'Instant', 'Exile target enchantment.', '{0}');
  const defs2 = [SERV, DEAD, OTHER, SPARK, NAIL];
  const names = (s: GameState, zone: 'battlefield' | 'exile'): string[] => s.zones[zone].map((id) => s.objects[id]!.defId);
  const entered = (): GameState => {
    const s0 = scenario([], { defs: defs2, p1: { hand: ['Test Servitude', 'Test Smite', 'Test Banish'], graveyard: ['Test Corpse'], battlefield: ['Test Bystander'] } });
    return resolveAll(cast(s0, 'Test Servitude'), { targets: [[obj(s0.zones.graveyard.p1![0]!)]] });
  };
  it('is full', () => expect(full(SERV)).toBe(true));
  it('the reanimated creature dies: it is exiled from the graveyard and the enchantment returns to its owner\'s hand', () => {
    const s0 = entered();
    expect(names(s0, 'battlefield')).toContain('Test Corpse');
    const corpse = named(s0, 'Test Corpse')[0]!;
    const s = resolveAll(cast(s0, 'Test Smite', { targets: [[obj(corpse)]] }));
    expect(names(s, 'exile')).toEqual(['Test Corpse']);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Corpse')).toBe(false);
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Test Servitude')).toBe(true);
    expect(names(s, 'battlefield')).not.toContain('Test Servitude');
  });
  it('negative: another creature dying does nothing (the trigger is the linked creature\'s)', () => {
    const s0 = entered();
    const s = resolveAll(cast(s0, 'Test Smite', { targets: [[obj(named(s0, 'Test Bystander')[0]!)]] }));
    expect(names(s, 'exile')).toEqual([]);
    expect(names(s, 'battlefield')).toContain('Test Servitude');
  });
  it('the enchantment leaves the battlefield: the creature put onto the battlefield with it is exiled; another creature stays', () => {
    const s0 = entered();
    const s = resolveAll(cast(s0, 'Test Banish', { targets: [[obj(named(s0, 'Test Servitude')[0]!)]] }));
    expect(names(s, 'exile')).toContain('Test Corpse');
    expect(names(s, 'battlefield')).toContain('Test Bystander');
    expect(names(s, 'battlefield')).not.toContain('Test Corpse');
  });
});
