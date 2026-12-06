/**
 * Commander group F, round edh-h-11: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 509.1c, 604.1, 205.3m      "All Goblins able to block ~ do so." (Marble Priest: "All Walls able to block this creature do so."): only creatures of that type are required.
 *   CR 115.1, 115.4               "target creature token, player, or planeswalker" (Coalborn Entity): one target that is a creature token, a planeswalker or a player.
 *   CR 608.2c, 608.2h, 611.2c-d   "Count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less than or equal to that number
 *                                 can't block this turn." (Rumbling Ruin): the number is counted once, as the ability resolves; which creatures it stops is not locked in.
 *   CR 604.1, 613.1f, 613.4c      "As long as ~ is enchanted, it gets +2/+2, has trample, and has "{R}: ..."" (Flaring Flame-Kin): all three only while the condition holds.
 *   CR 115.1, 608.2c, 702.24a     "When a player doesn't pay ~'s cumulative upkeep, ~ deals X damage to target player or planeswalker and each creature that player or that
 *                                 planeswalker's controller controls, where X is twice the number of age counters on ~ minus 2." (Heart of Bogardan): "that player" is the target,
 *                                 not the player who did not pay; the counters are read from the sacrificed permanent as it last existed (CR 608.2h).
 *   CR 609.4, 702.14a, 702.14c    "Creatures with landwalk abilities can be blocked as though they didn't have those abilities." (Staff of the Ages): every landwalk.
 *   CR 701.20e, 401.4, 404.1      "Look at the top five cards of target opponent's library. Put one of those cards into that player's graveyard and the rest on top of their
 *                                 library in any order." (Cruel Fate).
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, applyAction, type GameState, type ObjectId } from '../../../src/index';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, life, pass, put, scenario, zoneNames } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers, tweak } from '../../m4/helpers';
import { card, cast, full, pt, resolveAll, settle, tokens } from '../cmd3/helpers';

const bf = (s: GameState, defId: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && s.objects[id]!.controller === p);
const answerBlocks = (s: GameState, blocks: { blocker: ObjectId; attacker: ObjectId }[]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareBlockers' as const, blocks } });
const toBlocks = (s0: GameState, id: ObjectId): GameState => passUntil(declareAttackers(toDeclareAttackers(s0), [[id]]), (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage' || x.turn.step === 'endCombat', 'blockers or damage');
const activate = (s: GameState, src: ObjectId, n = 0): GameState => act(s, { type: 'activate', player: s.objects[src]!.controller, source: src, ability: activatedAbilities(s, s.objects[src]!)[n]!.key });
const targetsAnswer = (s: GameState, targets: { kind: 'object' | 'player'; id: string }[]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'chooseTargets' as const, targets } });

describe('CR 509.1c, 604.1, 205.3m: "All Goblins able to block ~ do so." (Marble Priest)', () => {
  const STATUE = card('Test Marble Statue', 'Artifact Creature — Cleric', 'All Goblins able to block ~ do so.', ['3', '3']);
  const GOBLIN = card('Test Raid Goblin', 'Creature — Goblin', '', ['1', '1']);
  const BEAR = card('Test Lone Bear', 'Creature — Bear', '', ['2', '2']);
  const defs = [STATUE, GOBLIN, BEAR];
  it('is full', () => expect(full(STATUE), JSON.stringify(STATUE.automation)).toBe(true));
  it('the Goblin must block it; the Bear need not', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Marble Statue'] }, p2: { battlefield: ['Test Raid Goblin', 'Test Lone Bear'] } });
    const statue = bf(s0, 'Test Marble Statue', 'p1')[0]!;
    const s = toBlocks(s0, statue);
    expect(s.pending?.kind).toBe('declareBlockers');
    const goblin = bf(s, 'Test Raid Goblin', 'p2')[0]!;
    const bear = bf(s, 'Test Lone Bear', 'p2')[0]!;
    expect(applyAction(s, answerBlocks(s, [])).error).toBeDefined();
    expect(applyAction(s, answerBlocks(s, [{ blocker: bear, attacker: statue }])).error).toBeDefined();
    expect(applyAction(s, answerBlocks(s, [{ blocker: goblin, attacker: statue }])).error).toBeUndefined();
    expect(applyAction(s, answerBlocks(s, [{ blocker: goblin, attacker: statue }, { blocker: bear, attacker: statue }])).error).toBeUndefined();
  });
  it('negative: with no Goblin on the other side nobody must block', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Marble Statue'] }, p2: { battlefield: ['Test Lone Bear'] } });
    const s = toBlocks(s0, bf(s0, 'Test Marble Statue', 'p1')[0]!);
    expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined();
  });
  it('negative: another creature attacking: the Goblin need not block it', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Marble Statue', 'Test Lone Bear'] }, p2: { battlefield: ['Test Raid Goblin'] } });
    const s = toBlocks(s0, bf(s0, 'Test Lone Bear', 'p1')[0]!);
    expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined();
  });
  it('negative: a tapped Goblin is not able to block (CR 509.1a), so no block is required', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Marble Statue'] }, p2: { battlefield: [{ name: 'Test Raid Goblin', tapped: true }] } });
    const s = toBlocks(s0, bf(s0, 'Test Marble Statue', 'p1')[0]!);
    if (s.pending?.kind === 'declareBlockers') expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined();
    else expect(['combatDamage', 'endCombat']).toContain(s.turn.step);
  });
});

describe('CR 115.1, 115.4: "~ deals 1 damage to target creature token, player, or planeswalker." (Coalborn Entity)', () => {
  const ENTITY = card('Test Cinder Sprite', 'Creature — Elemental', '{0}: ~ deals 1 damage to target creature token, player, or planeswalker.', ['2', '2']);
  const MAKER = card('Test Drill Call', 'Sorcery', 'Create a 1/1 white Soldier creature token.');
  const BEAR = card('Test Lone Bear', 'Creature — Bear', '', ['2', '2']);
  const defs = [ENTITY, MAKER, BEAR];
  const start = (): GameState => resolveAll(cast(advanceTo(scenario([], { defs, p1: { battlefield: ['Test Cinder Sprite'], hand: ['Test Drill Call'] }, p2: { battlefield: ['Test Lone Bear'] } }), 1, 'main1'), 'Test Drill Call'));
  it('is full', () => expect(full(ENTITY), JSON.stringify(ENTITY.automation)).toBe(true));
  it('a creature token is a legal target and is dealt the damage', () => {
    const s0 = start();
    const token = tokens(s0, 'p1')[0]!;
    const s1 = activate(s0, bf(s0, 'Test Cinder Sprite', 'p1')[0]!);
    expect(s1.pending?.kind).toBe('chooseTargets');
    const s = resolveAll(settle(s1, { targets: [{ kind: 'object', id: token }] }));
    expect(tokens(s, 'p1').length).toBe(0);
  });
  it('a player is a legal target and loses 1 life to the damage', () => {
    const s0 = start();
    const s = resolveAll(settle(activate(s0, bf(s0, 'Test Cinder Sprite', 'p1')[0]!), { targets: [{ kind: 'player', id: 'p2' }] }));
    expect(life(s, 'p2')).toBe(19);
  });
  it('negative: a creature that is not a token is not a legal target', () => {
    const s0 = start();
    const s1 = activate(s0, bf(s0, 'Test Cinder Sprite', 'p1')[0]!);
    expect(applyAction(s1, targetsAnswer(s1, [{ kind: 'object', id: bf(s1, 'Test Lone Bear', 'p2')[0]! }])).error).toBeDefined();
    expect(applyAction(s1, targetsAnswer(s1, [{ kind: 'object', id: bf(s1, 'Test Cinder Sprite', 'p1')[0]! }])).error).toBeDefined();
  });
});

describe('CR 608.2c, 608.2h, 611.2c, 611.2d: "Count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less than or equal to that number can\'t block this turn." (Rumbling Ruin)', () => {
  const RUIN = card('Test Shaking Ruin', 'Creature — Elemental', "When ~ enters, count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less than or equal to that number can't block this turn.", ['6', '6']);
  const HOST = card('Test Counter Host', 'Creature — Hydra', '', ['1', '1']);
  const BEAR = card('Test Lone Bear', 'Creature — Bear', '', ['2', '2']);
  const OGRE = card('Test Big Ogre', 'Creature — Ogre', '', ['3', '3']);
  const defs = [RUIN, HOST, BEAR, OGRE];
  /** The Ruin enters with `n` +1/+1 counters on your Hydra; then the Hydra attacks and the game stops at the declaration of blockers. */
  const entered = (n: number): GameState => resolveAll(cast(advanceTo(scenario([], { defs, p1: { battlefield: [{ name: 'Test Counter Host', counters: n > 0 ? { '+1/+1': n } : {} }], hand: ['Test Shaking Ruin'] }, p2: { battlefield: ['Test Lone Bear', 'Test Big Ogre', { name: 'Test Lone Bear', counters: { '+1/+1': 5 } }] } }), 1, 'main1'), 'Test Shaking Ruin'));
  const blockWith = (s0: GameState, defId: string): boolean => {
    const host = bf(s0, 'Test Counter Host', 'p1')[0]!;
    const s = toBlocks(s0, host);
    expect(s.pending?.kind).toBe('declareBlockers');
    const blocker = bf(s, defId, 'p2').find((id) => (s.objects[id]!.counters['+1/+1'] ?? 0) === 0)!;
    return applyAction(s, answerBlocks(s, [{ blocker, attacker: host }])).error === undefined;
  };
  it('is full', () => expect(full(RUIN), JSON.stringify(RUIN.automation)).toBe(true));
  it('two counters: the 2/2 cannot block this turn, the 3/3 can', () => {
    const s = entered(2);
    expect(blockWith(s, 'Test Lone Bear')).toBe(false);
    expect(blockWith(s, 'Test Big Ogre')).toBe(true);
  });
  it('the opponent\'s own counters are not counted (only creatures you control): five counters over there change nothing', () => {
    expect(blockWith(entered(2), 'Test Big Ogre')).toBe(true);
  });
  it('CR 608.2h, 611.2d: the number is fixed as the ability resolves: a third counter put on afterwards does not stop the 3/3', () => {
    const s = tweak(entered(2), (t) => { t.objects[bf(t, 'Test Counter Host', 'p1')[0]!]!.counters['+1/+1'] = 3; });
    expect(blockWith(s, 'Test Big Ogre')).toBe(true);
    expect(blockWith(s, 'Test Lone Bear')).toBe(false);
  });
  it('CR 611.2c: the set of creatures is not locked in: a 3/3 whose power drops to 2 later that turn cannot block', () => {
    const s = tweak(entered(2), (t) => { const ogre = bf(t, 'Test Big Ogre', 'p2')[0]!; t.objects[ogre]!.counters['-1/-1'] = 1; });
    expect(blockWith(s, 'Test Big Ogre')).toBe(false);
  });
  it('negative: no counters: the number is 0 and the 2/2 can block', () => {
    expect(blockWith(entered(0), 'Test Lone Bear')).toBe(true);
  });
});

describe('CR 604.1, 613.1f, 613.4c, 113.1a: "As long as ~ is enchanted, it gets +1/+1, has haste, and has "{0}: ~ gets +1/+0 until end of turn."" (Flaring Flame-Kin)', () => {
  const KIN = card('Test Kindled Kin', 'Creature — Elemental Warrior', 'As long as ~ is enchanted, it gets +1/+1, has haste, and has "{0}: ~ gets +1/+0 until end of turn."', ['2', '2']);
  const AURA = card('Test Plain Mantle', 'Enchantment — Aura', 'Enchant creature');
  const defs = [KIN, AURA];
  const start = (enchanted: boolean): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Kindled Kin'] } });
    return enchanted ? tweak(s0, (t) => { t.objects[put(t, 'p1', 'battlefield', 'Test Plain Mantle')]!.attachedTo = bf(t, 'Test Kindled Kin', 'p1')[0]!; }) : s0;
  };
  it('is full', () => expect(full(KIN), JSON.stringify(KIN.automation)).toBe(true));
  it('enchanted: it is 3/3, has haste and the activated ability, which pumps it', () => {
    const s0 = start(true);
    const kin = bf(s0, 'Test Kindled Kin', 'p1')[0]!;
    expect(pt(s0, kin)).toBe('3/3');
    expect(hasKeyword(getChars(s0, kin)!, 'haste')).toBe(true);
    expect(activatedAbilities(s0, s0.objects[kin]!).length).toBe(1);
    const s = resolveAll(settle(activate(s0, kin)));
    expect(pt(s, kin)).toBe('4/3');
  });
  it('negative: not enchanted: it is 2/2 with no haste and no activated ability', () => {
    const s0 = start(false);
    const kin = bf(s0, 'Test Kindled Kin', 'p1')[0]!;
    expect(pt(s0, kin)).toBe('2/2');
    expect(hasKeyword(getChars(s0, kin)!, 'haste')).toBe(false);
    expect(activatedAbilities(s0, s0.objects[kin]!).length).toBe(0);
  });
});

describe('CR 701.20e, 608.2d, 401.4, 404.1: "Look at the top three cards of target opponent\'s library. Put one of those cards into that player\'s graveyard and the rest on top of their library in any order." (Cruel Fate)', () => {
  const FATE = card('Test Unkind Fate', 'Sorcery', "Look at the top three cards of target opponent's library. Put one of those cards into that player's graveyard and the rest on top of their library in any order.");
  const A = card('Test Card Alpha', 'Creature — Bear', '', ['2', '2']);
  const B = card('Test Card Beta', 'Creature — Bear', '', ['2', '2']);
  const C = card('Test Card Gamma', 'Creature — Bear', '', ['2', '2']);
  const defs = [FATE, A, B, C];
  const start = (): GameState => {
    const s0 = advanceTo(scenario([], { defs, p1: { hand: ['Test Unkind Fate'] } }), 1, 'main1');
    // the three named cards are the top three of p2's library
    return tweak(s0, (t) => { for (const n of ['Test Card Gamma', 'Test Card Beta', 'Test Card Alpha']) { const id = put(t, 'p2', 'library', n); const lib = t.zones.library['p2']!; lib.splice(lib.indexOf(id), 1); lib.unshift(id); } });
  };
  it('is full', () => expect(full(FATE), JSON.stringify(FATE.automation)).toBe(true));
  it('the setup puts the three named cards on top of the opponent\'s library', () => {
    expect(zoneNames(start(), 'library', 'p2').slice(0, 3).sort()).toEqual(['Test Card Alpha', 'Test Card Beta', 'Test Card Gamma']);
  });
  it('you choose one of the three: it goes to that player\'s graveyard; the other two stay on top of their library; nothing goes to yours but the spell', () => {
    const s0 = start();
    const size = s0.zones.library['p2']!.length;
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Unkind Fate', 'hand', 'p1') }), { targets: [{ kind: 'player', id: 'p2' }] });
    for (let guard = 0; guard < 10 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; guard++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending?.player).toBe('p1');
    const options = (s.pending as unknown as { options: ObjectId[] }).options;
    expect(options.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Card Alpha', 'Test Card Beta', 'Test Card Gamma']);
    const beta = options.find((id) => s.objects[id]!.defId === 'Test Card Beta')!;
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [beta] }));
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Card Beta']);
    expect(zoneNames(s, 'graveyard', 'p1')).toEqual(['Test Unkind Fate']);
    expect(s.zones.library['p2']!.length).toBe(size - 1);
    expect(zoneNames(s, 'library', 'p2').slice(0, 2).sort()).toEqual(['Test Card Alpha', 'Test Card Gamma']);
  });
  it('negative: you are not a legal target ("target opponent")', () => {
    const s0 = start();
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Unkind Fate', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(applyAction(s, targetsAnswer(s, [{ kind: 'player', id: 'p1' }])).error).toBeDefined();
    expect(applyAction(s, targetsAnswer(s, [{ kind: 'player', id: 'p2' }])).error).toBeUndefined();
  });
});

describe('CR 115.1, 608.2c, 608.2h, 702.24a: "When a player doesn\'t pay ~\'s cumulative upkeep, ~ deals X damage to target player or planeswalker and each creature that player or that planeswalker\'s controller controls, where X is twice the number of age counters on ~ minus 2." (Heart of Bogardan)', () => {
  const HEART = card('Test Molten Heart', 'Enchantment', "Cumulative upkeep {2}\nWhen a player doesn't pay ~'s cumulative upkeep, ~ deals X damage to target player or planeswalker and each creature that player or that planeswalker's controller controls, where X is twice the number of age counters on ~ minus 2.");
  const BEAR = card('Test Lone Bear', 'Creature — Bear', '', ['2', '2']);
  const OGRE = card('Test Big Ogre', 'Creature — Ogre', '', ['3', '3']);
  const GIANT = card('Test Huge Giant', 'Creature — Giant', '', ['5', '5']);
  const defs = [HEART, BEAR, OGRE, GIANT];
  /** p1's next upkeep (turn 3) with `age` age counters already on the enchantment; the decisions are answered (`pay` the cumulative upkeep or not; the damage targets `target`). */
  const upkeep = (age: number, pay: boolean, target: 'p1' | 'p2', lands = 0): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: [{ name: 'Test Molten Heart', counters: age > 0 ? { age } : {} }, 'Test Lone Bear', ...Array(lands).fill('Plains')] }, p2: { battlefield: ['Test Big Ogre', 'Test Huge Giant'] } });
    let s = advanceTo(s0, 3, 'upkeep');
    for (let guard = 0; guard < 60; guard++) {
      const d = s.pending;
      if (!d) break;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: pay });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] });
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return s;
  };
  it('is full', () => expect(full(HEART), JSON.stringify(HEART.automation)).toBe(true));
  it('not paid with three age counters: it is sacrificed and deals 4 damage (2 x 3 - 2, read as it last existed) to the target player and each creature THAT player controls', () => {
    const s = upkeep(2, false, 'p2');
    expect(bf(s, 'Test Molten Heart', 'p1')).toEqual([]);
    expect(life(s, 'p2')).toBe(16);
    expect(life(s, 'p1')).toBe(20);
    expect(bf(s, 'Test Big Ogre', 'p2')).toEqual([]);
    expect(bf(s, 'Test Huge Giant', 'p2').length).toBe(1);
    expect(s.objects[bf(s, 'Test Huge Giant', 'p2')[0]!]!.damage).toBe(4);
    // the creature of the player who did not pay is not "that player's": untouched
    expect(bf(s, 'Test Lone Bear', 'p1').length).toBe(1);
    expect(s.objects[bf(s, 'Test Lone Bear', 'p1')[0]!]!.damage).toBe(0);
  });
  it('the target may be the player who did not pay: then that player and their creatures are dealt the damage, not the opponent\'s', () => {
    const s = upkeep(2, false, 'p1');
    expect(life(s, 'p1')).toBe(16);
    expect(life(s, 'p2')).toBe(20);
    expect(bf(s, 'Test Lone Bear', 'p1')).toEqual([]);
    expect(bf(s, 'Test Big Ogre', 'p2').length).toBe(1);
  });
  it('one age counter: X is 0, no damage', () => {
    const s = upkeep(0, false, 'p2');
    expect(bf(s, 'Test Molten Heart', 'p1')).toEqual([]);
    expect(life(s, 'p2')).toBe(20);
    expect(bf(s, 'Test Big Ogre', 'p2').length).toBe(1);
  });
  it('negative: the cumulative upkeep is paid: nothing triggers, the enchantment stays', () => {
    const s = upkeep(2, true, 'p2', 6);
    expect(bf(s, 'Test Molten Heart', 'p1').length).toBe(1);
    expect(s.objects[bf(s, 'Test Molten Heart', 'p1')[0]!]!.counters['age']).toBe(3);
    expect(life(s, 'p2')).toBe(20);
    expect(bf(s, 'Test Big Ogre', 'p2').length).toBe(1);
  });
});

describe('CR 609.4, 702.14a, 702.14c: "Creatures with landwalk abilities can be blocked as though they didn\'t have those abilities." (Staff of the Ages)', () => {
  const STAFF = card('Test Old Staff', 'Artifact', "Creatures with landwalk abilities can be blocked as though they didn't have those abilities.");
  const SWIMMER = card('Test Tide Swimmer', 'Creature — Merfolk', 'Islandwalk', ['2', '2']);
  const STALKER = card('Test Waste Stalker', 'Creature — Cat', 'Nonbasic landwalk', ['2', '2']);
  const FLYER = card('Test Sky Hawk', 'Creature — Bird', 'Flying', ['1', '1']);
  const BEAR = card('Test Lone Bear', 'Creature — Bear', '', ['2', '2']);
  const TOWER = card('Test Odd Tower', 'Land', '{T}: Add {C}.');
  const ISLAND = card('Island', 'Basic Land — Island', '{T}: Add {U}.');
  const defs = [STAFF, SWIMMER, STALKER, FLYER, BEAR, TOWER, ISLAND];
  /** Can p2's Bear block this attacker of p1? p2 controls an Island and a nonbasic land; the Staff is on `staff`'s battlefield, or nowhere. */
  const canBlock = (attacker: string, staff: 'p1' | 'p2' | null): boolean => {
    const s0 = scenario([], { defs, p1: { battlefield: [attacker, ...(staff === 'p1' ? ['Test Old Staff'] : [])] }, p2: { battlefield: ['Test Lone Bear', 'Island', 'Test Odd Tower', ...(staff === 'p2' ? ['Test Old Staff'] : [])] } });
    const a = bf(s0, attacker, 'p1')[0]!;
    const s = toBlocks(s0, a);
    if (s.pending?.kind !== 'declareBlockers') return false;
    return applyAction(s, answerBlocks(s, [{ blocker: bf(s, 'Test Lone Bear', 'p2')[0]!, attacker: a }])).error === undefined;
  };
  it('is full', () => expect(full(STAFF), JSON.stringify(STAFF.automation)).toBe(true));
  it('negative (the baseline): without it a creature with islandwalk or nonbasic landwalk cannot be blocked by a player with such a land', () => {
    expect(canBlock('Test Tide Swimmer', null)).toBe(false);
    expect(canBlock('Test Waste Stalker', null)).toBe(false);
  });
  it('with it (controlled by either player) both can be blocked: every landwalk ability is ignored, whatever its land words', () => {
    expect(canBlock('Test Tide Swimmer', 'p2')).toBe(true);
    expect(canBlock('Test Waste Stalker', 'p2')).toBe(true);
    expect(canBlock('Test Tide Swimmer', 'p1')).toBe(true);
  });
  it('negative: another evasion ability is not ignored: a creature with flying still cannot be blocked by a creature without flying or reach', () => {
    expect(canBlock('Test Sky Hawk', 'p2')).toBe(false);
  });
});
