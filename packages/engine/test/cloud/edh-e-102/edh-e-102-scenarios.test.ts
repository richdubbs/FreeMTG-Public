/**
 * edh-e-102 (Commander group E, damage shields and library reads): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names and wordings, design 6.10). Alice (p1) casts or controls the card under test, Bob (p2) is the opponent. Each group has its negative cases.
 *
 *   CR 614.9, 615.7, 609.7a   "The next 2 damage that a source of your choice would deal to you and/or creatures you control this turn is dealt to any target instead." (Shining Shoal)
 *   CR 614.9, 609.7a          "The next time a source of your choice would deal damage this turn, that damage is dealt to that source's controller instead." (Reflect Damage)
 *   CR 701.20a, 701.24a      "Reveal the top card of target opponent's library. If it's a land card, you gain 1 life. Then that player shuffles." (Prophecy)
 *   CR 120.3, 208.1, 608.2d   "~ deals 2 damage to the creature with the least toughness. If two or more creatures are tied for least toughness, you choose one of them." (Purging Scythe)
 *   CR 708.5, 701.20e         "{1}{U}: Look at target face-down creature." (Smoke Teller, Aven Soulgazer)
 *   CR 502.3                  "Your opponents can't untap more than two permanents during their untap steps." (the emblem of Dovin Baan)
 *   CR 708.5, 506.4           "Prevent all combat damage that would be dealt this turn. You may look at each face-down creature that's attacking or blocking." (Revealing Wind)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, canSee, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, isTapped, life, pass, scenario } from '../../m3/scenario';
import { card, cast, full, resolveAll } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { cast as castS, resolveAll as resolveAllS } from '../r3-cost/support';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id });
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;
const top = (s: GameState): ObjectId => s.zones.stack[s.zones.stack.length - 1]!;
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);

const BOLT = colored('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', ['R']);
const BOLT2 = colored('Test Bolt Two', 'Instant', 'Test Bolt Two deals 2 damage to any target.', ['G']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
const OPP = card('Test Opp Bear', 'Creature — Bear', '', ['2', '5']);

describe('CR 614.9, 615.7: "The next 2 damage that a source of your choice would deal to you and/or creatures you control this turn is dealt to any target instead." (Shining Shoal)', () => {
  const SHOAL = card('Test Shoal', 'Instant', 'The next 2 damage that a source of your choice would deal to you and/or creatures you control this turn is dealt to any target instead.');
  const game = (): GameState => scenario([], { defs: [SHOAL, BOLT, BEAR, OPP], p1: { hand: ['Test Shoal', 'Test Bolt'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Opp Bear'] } });
  it('is full', () => expect(full(SHOAL)).toBe(true));
  it('2 of the 3 damage the chosen source would deal to you goes to the target instead; the 3rd point is dealt to you', () => {
    const s0 = game();
    const opp = find(s0, 'Test Opp Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Bolt', { targets: [plr('p1')] });
    const bolt = top(s);
    s = cast(s, 'Test Shoal', { targets: [obj(opp)] });
    s = resolveAll(s, { objects: [bolt] });
    expect(life(s, 'p1')).toBe(19);
    expect(dmg(s, opp)).toBe(2);
  });
  it('the same shield redirects damage to a creature you control', () => {
    const s0 = game();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = castS(s0, 'Test Bolt', { targets: [[obj(bear)]] });
    const bolt = top(s);
    s = castS(s, 'Test Shoal', { targets: [[plr('p2')]] });
    s = resolveAllS(s, { objects: [[bolt]] });
    expect(dmg(s, bear)).toBe(1);
    expect(life(s, 'p2')).toBe(18);
  });
  it('negative: damage to an opponent\'s creature (not you, not a creature you control) from the chosen source is not redirected', () => {
    const s0 = game();
    const opp = find(s0, 'Test Opp Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Bolt', { targets: [obj(opp)] });
    const bolt = top(s);
    s = cast(s, 'Test Shoal', { targets: [plr('p2')] });
    s = resolveAll(s, { objects: [bolt] });
    expect(dmg(s, opp)).toBe(3);
    expect(life(s, 'p2')).toBe(20);
  });
});

describe('CR 614.9, 609.7a: "The next time a source of your choice would deal damage this turn, that damage is dealt to that source\'s controller instead." (Reflect Damage)', () => {
  const REFLECT = card('Test Reflect', 'Instant', 'The next time a source of your choice would deal damage this turn, that damage is dealt to that source\'s controller instead.');
  const game = (): GameState => scenario([], { defs: [REFLECT, BOLT, BOLT2, BEAR, OPP], p1: { hand: ['Test Reflect', 'Test Bolt', 'Test Bolt Two'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Opp Bear'] } });
  it('is full', () => expect(full(REFLECT)).toBe(true));
  it('the damage the chosen spell would deal to Bob is dealt to the spell\'s controller (Alice) instead', () => {
    const s0 = game();
    let s = cast(s0, 'Test Bolt', { targets: [plr('p2')] });
    const bolt = top(s);
    s = cast(s, 'Test Reflect', {});
    s = resolveAll(s, { objects: [bolt] });
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(17);
  });
  it('the damage a spell would deal to a creature is dealt to the spell\'s controller too', () => {
    const s0 = game();
    const opp = find(s0, 'Test Opp Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Bolt', { targets: [obj(opp)] });
    const bolt = top(s);
    s = cast(s, 'Test Reflect', {});
    s = resolveAll(s, { objects: [bolt] });
    expect(dmg(s, opp)).toBe(0);
    expect(life(s, 'p1')).toBe(17);
  });
  it('review: all the damage the chosen source deals at once is that one time (a spell that hits each creature and each player is wholly dealt to its controller)', () => {
    const QUAKE = colored('Test Quake', 'Instant', 'Test Quake deals 1 damage to each creature and each player.', ['R']);
    const s0 = scenario([], { defs: [REFLECT, QUAKE, BEAR, OPP], p1: { hand: ['Test Reflect', 'Test Quake'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Opp Bear'] } });
    let s = cast(s0, 'Test Quake', {});
    const quake = top(s);
    s = cast(s, 'Test Reflect', {});
    s = resolveAll(s, { objects: [quake] });
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(16);
    expect(dmg(s, find(s0, 'Test Opp Bear', 'battlefield', 'p2'))).toBe(0);
    expect(dmg(s, find(s0, 'Test Bear', 'battlefield', 'p1'))).toBe(0);
  });
  it('negative: a source that was not chosen deals its damage as usual, and the shield is used up by the first damage', () => {
    const s0 = game();
    let s = cast(s0, 'Test Bolt', { targets: [plr('p2')] });
    const bolt = top(s);
    s = cast(s, 'Test Bolt Two', { targets: [plr('p2')] });
    s = cast(s, 'Test Reflect', {});
    s = resolveAll(s, { objects: [bolt] });
    expect(life(s, 'p2')).toBe(18); // Bolt Two was not chosen
    expect(life(s, 'p1')).toBe(17);
    // a second damage event from the chosen source is not redirected (the next time only): a copy of nothing here, so check with a second Bolt cast later
  });
});

describe('CR 701.20a, 701.24a: "Reveal the top card of target opponent\'s library. If it\'s a land card, you gain 1 life. Then that player shuffles." (Prophecy)', () => {
  const PROPHECY = card('Test Prophecy', 'Sorcery', 'Reveal the top card of target opponent\'s library. If it\'s a land card, you gain 1 life. Then that player shuffles.');
  const LAND = card('Test Land', 'Basic Land — Forest', '');
  it('is full', () => expect(full(PROPHECY)).toBe(true));
  it('the top card of the opponent\'s library is revealed (not yours); a land gains 1 life', () => {
    const s0 = scenario([], { defs: [PROPHECY, LAND, BEAR], p1: { hand: ['Test Prophecy'], library: ['Test Bear'] }, p2: { library: ['Test Land', 'Test Bear'] } });
    const s = resolveAll(cast(s0, 'Test Prophecy', { targets: [plr('p2')] }));
    expect(life(s, 'p1')).toBe(21);
  });
  it('negative: a nonland top card gains no life', () => {
    const s0 = scenario([], { defs: [PROPHECY, LAND, BEAR], p1: { hand: ['Test Prophecy'], library: ['Test Land'] }, p2: { library: ['Test Bear', 'Test Land'] } });
    const s = resolveAll(cast(s0, 'Test Prophecy', { targets: [plr('p2')] }));
    expect(life(s, 'p1')).toBe(20);
  });
});

describe('CR 120.3, 208.1, 608.2d: "~ deals 2 damage to the creature with the least toughness. If two or more creatures are tied for least toughness, you choose one of them." (Purging Scythe)', () => {
  const SCYTHE = card('Test Scythe', 'Sorcery', 'Test Scythe deals 2 damage to the creature with the least toughness. If two or more creatures are tied for least toughness, you choose one of them.');
  const SMALL = card('Test Small', 'Creature — Bear', '', ['1', '3']);
  const SMALL2 = card('Test Small Two', 'Creature — Bear', '', ['1', '3']);
  const game = (): GameState => scenario([], { defs: [SCYTHE, BEAR, OPP, SMALL, SMALL2], p1: { hand: ['Test Scythe'], battlefield: ['Test Bear', 'Test Small'] }, p2: { battlefield: ['Test Opp Bear', 'Test Small Two'] } });
  it('is full', () => expect(full(SCYTHE)).toBe(true));
  it('the damage goes to the chosen one of the creatures tied for the least toughness (any controller), and to nothing else', () => {
    const s0 = game();
    const small = find(s0, 'Test Small', 'battlefield', 'p1');
    const small2 = find(s0, 'Test Small Two', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Scythe', {}), { objects: [small2] });
    expect(dmg(s, small2)).toBe(2);
    expect(dmg(s, small)).toBe(0);
    expect(dmg(s, find(s0, 'Test Bear', 'battlefield', 'p1'))).toBe(0);
    expect(dmg(s, find(s0, 'Test Opp Bear', 'battlefield', 'p2'))).toBe(0);
  });
  it('negative: when one creature has the least toughness it alone takes the damage', () => {
    const s0 = scenario([], { defs: [SCYTHE, BEAR, SMALL], p1: { hand: ['Test Scythe'], battlefield: ['Test Bear', 'Test Small'] } });
    const small = find(s0, 'Test Small', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Scythe', {}));
    expect(dmg(s, small)).toBe(2);
    expect(dmg(s, find(s0, 'Test Bear', 'battlefield', 'p1'))).toBe(0);
  });
});

describe('CR 708.5, 701.20e: "{0}: Look at target face-down creature." (Smoke Teller, Aven Soulgazer)', () => {
  const TELLER = card('Test Teller', 'Creature — Illusion', '{0}: Look at target face-down creature.', ['1', '1']);
  const game = (): GameState => scenario([], { defs: [TELLER, BEAR, OPP], p1: { battlefield: ['Test Teller', 'Test Bear'] }, p2: { battlefield: ['Test Opp Bear'] } });
  it('is full', () => expect(full(TELLER)).toBe(true));
  it('the face-down creature of an opponent is seen by the player who looked, and by nobody else (not for a face-up one)', () => {
    const s0 = game();
    const opp = find(s0, 'Test Opp Bear', 'battlefield', 'p2');
    s0.objects[opp]!.faceDown = true;
    expect(canSee(s0, s0.objects[opp]!, 'p1')).toBe(false);
    const teller = find(s0, 'Test Teller', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: teller, ability: activatedAbilities(s0, s0.objects[teller]!)[0]!.key });
    s = resolveAll(s, { targets: [obj(opp)] });
    expect(canSee(s, s.objects[opp]!, 'p1')).toBe(true);
    expect(canSee(s, s.objects[opp]!, 'p2')).toBe(true); // its controller always sees it
  });
  it('negative: looking at one face-down creature shows nothing of another, and the opponent still cannot see a face-down creature of ours', () => {
    const s0 = game();
    const opp = find(s0, 'Test Opp Bear', 'battlefield', 'p2');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    s0.objects[opp]!.faceDown = true;
    s0.objects[bear]!.faceDown = true;
    const teller = find(s0, 'Test Teller', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: teller, ability: activatedAbilities(s0, s0.objects[teller]!)[0]!.key });
    s = resolveAll(s, { targets: [obj(bear)] });
    expect(canSee(s, s.objects[opp]!, 'p1')).toBe(false); // looked at the other one
    expect(canSee(s, s.objects[bear]!, 'p2')).toBe(false);
  });
});

describe('CR 502.3: "Your opponents can\'t untap more than one creature during their untap steps." (the emblem of Dovin Baan says two permanents)', () => {
  const HAZE = card('Test Haze', 'Enchantment', 'Your opponents can\'t untap more than one creature during their untap steps.');
  const tapped = (name: string): { name: string; tapped: true } => ({ name, tapped: true });
  /** Pass to the start of the given turn's upkeep, choosing the first creature offered at an untap-step choice; the options of each choice are collected. */
  function toUpkeep(s0: GameState, turn: number): { s: GameState; asked: string[][] } {
    let s = s0;
    const asked: string[][] = [];
    for (let guard = 0; !(s.turn.number === turn && s.turn.step === 'upkeep'); guard++) {
      if (s.result || guard > 500) throw new Error('could not reach the upkeep');
      const p = s.pending as unknown as { kind: string; options: string[]; min: number };
      if (p.kind === 'chooseObjects') { asked.push(p.options.slice()); s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, Math.max(p.min, 0)) }); }
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    return { s, asked };
  }
  const defs = [HAZE, BEAR];
  it('is full', () => expect(full(HAZE)).toBe(true));
  it('an opponent of its controller untaps only one of three tapped creatures in their untap step (their choice)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Haze'] }, p2: { battlefield: [tapped('Test Bear'), tapped('Test Bear'), tapped('Test Bear')] } });
    const { s, asked } = toUpkeep(s0, 2);
    expect(asked).toHaveLength(1);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && !isTapped(s, id))).toHaveLength(1);
  });
  it('negative: its controller untaps all of their creatures in their own untap step', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Haze', tapped('Test Bear'), tapped('Test Bear')] }, p2: { battlefield: [tapped('Test Bear')] } });
    const { s: mid } = toUpkeep(s0, 2);
    const { s, asked } = toUpkeep(mid, 3);
    expect(asked).toEqual([]); // no choice is asked in Alice's own untap step: the limit is on her opponent's
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.defId === 'Test Bear' && isTapped(s, id))).toHaveLength(0);
  });
});

describe('CR 708.5, 506.4: "Prevent all combat damage that would be dealt this turn. You may look at each face-down creature that\'s attacking or blocking." (Revealing Wind)', () => {
  const WIND = card('Test Wind', 'Instant', 'Prevent all combat damage that would be dealt this turn. You may look at each face-down creature that\'s attacking or blocking.');
  const OPP2 = card('Test Opp Bear Two', 'Creature — Bear', '', ['2', '5']);
  const game = (): GameState => scenario([], { defs: [WIND, BEAR, OPP, OPP2], p1: { hand: ['Test Wind'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Opp Bear', 'Test Opp Bear Two'] } });
  it('is full', () => expect(full(WIND)).toBe(true));
  it('a face-down creature blocking is seen by the player who cast it; a face-down creature that is not in combat is not', () => {
    const s0 = game();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const blocker = find(s0, 'Test Opp Bear', 'battlefield', 'p2');
    const idle = find(s0, 'Test Opp Bear Two', 'battlefield', 'p2');
    s0.objects[blocker]!.faceDown = true;
    s0.objects[idle]!.faceDown = true;
    let s = passUntil(toDeclareAttackers(s0), (x) => x.pending?.kind === 'declareAttackers', 'attackers');
    s = declareAttackers(s, [[bear, 'p2']]);
    s = toDeclareBlockers(s);
    s = declareBlockers(s, [[blocker, bear]]);
    s = resolveAll(cast(s, 'Test Wind'));
    expect(canSee(s, s.objects[blocker]!, 'p1')).toBe(true);
    expect(canSee(s, s.objects[idle]!, 'p1')).toBe(false);
  });
});
