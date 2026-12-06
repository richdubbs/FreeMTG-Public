/**
 * edh-j-34 (Commander round edh-j-34): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 509.1c, 509.1b   "Target creature defending player controls can block any number of creatures this turn. It blocks each attacking creature this turn if able." (Blaze of Glory)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { cast, resolveAll, target } from '../../m5/cr-examples/helpers';
import { requirementHits } from '../../../src/statics/requirements';
import { card, full } from '../cmd3/helpers';

const BLAZE = card('Test Rally Cry', 'Instant', 'Cast this spell only during combat before blockers are declared.\nTarget creature defending player controls can block any number of creatures this turn. It blocks each attacking creature this turn if able.', undefined, '{0}');
const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const FLYER = card('Test Flyer', 'Creature — Bird', 'Flying', ['1', '1']);
const REACHLESS = card('Test Sloth', 'Creature — Sloth', '', ['1', '1']);

describe('CR 509.1c: "Target creature defending player controls can block any number of creatures this turn. It blocks each attacking creature this turn if able."', () => {
  it('is full', () => expect(full(BLAZE)).toBe(true));
  const setup = (blockers: string[], attackers: string[]): { s: GameState; attackers: ObjectId[]; blocker: ObjectId; other?: ObjectId } => {
    const s0 = scenario([], { defs: [BLAZE, WOLF, BEAR, OGRE, FLYER, REACHLESS], p1: { hand: ['Test Rally Cry'], battlefield: attackers }, p2: { battlefield: blockers } });
    const ids = attackers.map((n, i) => s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === n && s0.objects[id]!.controller === 'p1')[0 + (attackers.slice(0, i).filter((x) => x === n).length)]!);
    let s = declareAttackers(toDeclareAttackers(s0), ids.map((a) => [a] as [ObjectId]));
    s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p1' && x.zones.stack.length === 0, 'priority after attackers', 10);
    const blocker = find(s0, blockers[0]!, 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Test Rally Cry', [target(blocker)]));
    return { s, attackers: ids, blocker };
  };
  const toBlocks = (s: GameState): GameState => toDeclareBlockers(s);
  it('the chosen creature must block both attackers: a declaration that blocks only one is rejected, the one that blocks both is accepted', () => {
    const { s, attackers, blocker } = setup(['Test Ogre'], ['Test Wolf', 'Test Bear']);
    const b = toBlocks(s);
    expect(requirementHits(b, 'block', [blocker], attackers).length).toBe(2); // one requirement for each attacker
    expect(() => answer(b, { kind: 'declareBlockers', blocks: [{ blocker, attacker: attackers[0]! }] })).toThrow(/block/i);
    expect(() => answer(b, { kind: 'declareBlockers', blocks: [] })).toThrow(/block/i);
    const ok = answer(b, { kind: 'declareBlockers', blocks: [{ blocker, attacker: attackers[0]! }, { blocker, attacker: attackers[1]! }] });
    expect(ok.pending?.kind).not.toBe('declareBlockers');
  });
  it('negative: without the spell the same creature may block just one attacker, or none', () => {
    const s0 = scenario([], { defs: [BLAZE, WOLF, BEAR, OGRE], p1: { battlefield: ['Test Wolf', 'Test Bear'] }, p2: { battlefield: ['Test Ogre'] } });
    const wolf = find(s0, 'Test Wolf', 'battlefield', 'p1');
    const b = toBlocks(declareAttackers(toDeclareAttackers(s0), [[wolf], [find(s0, 'Test Bear', 'battlefield', 'p1')]]));
    const ogre = find(b, 'Test Ogre', 'battlefield', 'p2');
    expect(answer(b, { kind: 'declareBlockers', blocks: [{ blocker: ogre, attacker: wolf }] }).pending?.kind).not.toBe('declareBlockers');
  });
  it('an attacker the creature cannot block does not have to be blocked (flying, no reach): "if able"', () => {
    const { s, attackers, blocker } = setup(['Test Ogre'], ['Test Wolf', 'Test Flyer']);
    const b = toBlocks(s);
    const wolf = attackers[0]!;
    expect(() => answer(b, { kind: 'declareBlockers', blocks: [] })).toThrow(/block/i);
    expect(answer(b, { kind: 'declareBlockers', blocks: [{ blocker, attacker: wolf }] }).pending?.kind).not.toBe('declareBlockers');
  });
  it('other creatures of the defending player are not required to block', () => {
    const { s, attackers, blocker } = setup(['Test Ogre', 'Test Sloth'], ['Test Wolf']);
    const b = toBlocks(s);
    const sloth = find(s, 'Test Sloth', 'battlefield', 'p2');
    expect(() => answer(b, { kind: 'declareBlockers', blocks: [{ blocker: sloth, attacker: attackers[0]! }] })).toThrow(/block/i); // the chosen creature must still block
    expect(answer(b, { kind: 'declareBlockers', blocks: [{ blocker, attacker: attackers[0]! }] }).pending?.kind).not.toBe('declareBlockers'); // the Sloth stays out of it
  });
  it('three attackers: it must block all three', () => {
    const { s, attackers, blocker } = setup(['Test Ogre'], ['Test Wolf', 'Test Bear', 'Test Wolf']);
    const b = toBlocks(s);
    expect(() => answer(b, { kind: 'declareBlockers', blocks: attackers.slice(0, 2).map((attacker) => ({ blocker, attacker })) })).toThrow(/block/i);
    expect(answer(b, { kind: 'declareBlockers', blocks: attackers.map((attacker) => ({ blocker, attacker })) }).pending?.kind).not.toBe('declareBlockers');
  });
  it('eight attackers: the requirement is still enforced (the slots of one creature are searched once, in order)', () => {
    const names = Array(8).fill('Test Wolf') as string[];
    const { s, attackers, blocker } = setup(['Test Ogre'], names);
    const b = toBlocks(s);
    expect(() => answer(b, { kind: 'declareBlockers', blocks: attackers.slice(0, 7).map((attacker) => ({ blocker, attacker })) })).toThrow(/block/i);
    expect(answer(b, { kind: 'declareBlockers', blocks: attackers.map((attacker) => ({ blocker, attacker })) }).pending?.kind).not.toBe('declareBlockers');
  });
  void act; void pass;
});
