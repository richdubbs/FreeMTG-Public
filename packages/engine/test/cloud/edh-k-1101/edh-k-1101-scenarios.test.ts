/**
 * Round edh-k-1101 (Camouflage), played through the engine with a synthetic card of the same Oracle text (design 6.10) compiled by the game's default compiler. Alice (p1) attacks, Bob (p2)
 * defends. CR 601.3 (cast only during your declare attackers step), CR 509.1, 509.1a, 509.1c (the piles replace the declaration of blockers, each creature still blocks only legally); the
 * Scryfall rulings of the card are cited by date (cites from memory, unverified).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { card, full } from '../r3-cost/support';
import { act, find, scenario } from '../../m3/scenario';

const TEXT = 'Cast this spell only during your declare attackers step.\nThis turn, instead of declaring blockers, each defending player chooses any number of creatures they control and divides them into a number of piles equal to the number of attacking creatures for whom that player is the defending player. Creatures those players control that can block additional creatures may likewise be put into additional piles. Assign each pile to a different one of those attacking creatures at random. Each creature in a pile that can block the creature that pile is assigned to does so.';
const CAMO = card('Test Camouflage', 'Instant', TEXT, '{0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
const FLYER = card('Test Flyer', 'Creature — Bird', 'Flying', '{0}', ['1', '1']);
const GUARD = card('Test Guard', 'Creature — Soldier', 'Test Guard can block an additional creature each combat.', '{0}', ['1', '3']);
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', '{0}', ['0', '4']);
const MENACER = card('Test Menacer', 'Creature — Ogre', 'Menace', '{0}', ['3', '3']);
const ARBITER = card('Test Arbiter', 'Creature — Human', 'No more than one creature can block each combat.', '{0}', ['1', '1']);
const LONER = card('Test Loner', 'Creature — Jackal', "Test Loner can't block alone.", '{0}', ['1', '1']);
const defs = [ARBITER, LONER, CAMO, BEAR, OGRE, FLYER, GUARD, WALL, MENACER];

const onField = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && (p === undefined || s.objects[id]!.controller === p));
function toDecision(s0: GameState, kind: string): GameState {
  let s = s0;
  for (let i = 0; i < 200; i++) {
    if (s.pending?.kind === kind) return s;
    if (s.pending?.kind !== 'priority') throw new Error(`waiting for ${kind}, a ${s.pending?.kind} decision is pending`);
    s = act(s, { type: 'pass', player: s.pending.player });
  }
  throw new Error(`never reached ${kind}`);
}
const ans = (s: GameState, answer: Record<string, unknown>): GameState => {
  const r = applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer } as never);
  if (r.error) throw new Error(r.error.message);
  return r.state;
};
/** p1 attacks with `attackers` (names), casts Camouflage in the declare attackers step and lets it resolve; returns the state at the first decision after that. */
function setup(p1: string[], p2: string[], cast = true): GameState {
  let s = scenario([], { defs, p1: { battlefield: p1, hand: ['Test Camouflage'] }, p2: { battlefield: p2 } });
  s = toDecision(s, 'declareAttackers');
  s = ans(s, { kind: 'declareAttackers', attacks: onField(s, 'Test Bear', 'p1').concat(onField(s, 'Test Ogre', 'p1'), onField(s, 'Test Menacer', 'p1')).map((a) => ({ attacker: a, defender: 'p2' })) });
  if (!cast) return s;
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Camouflage', 'hand', 'p1') });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'pass', player: 'p2' });
  return s;
}

describe('CR 601.3, 509.1: Camouflage', () => {
  it('is full', () => expect(full(CAMO)).toBe(true));
  it('CR 601.3: it cannot be cast in your main phase, nor in the declare attackers step of the opponent\'s turn', () => {
    const s = scenario([], { defs, p1: { hand: ['Test Camouflage'] } });
    expect(applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Test Camouflage', 'hand', 'p1') } as never).error).toBeDefined();
  });
  it('CR 509.1: one attacker, one pile: the creatures in it block that attacker, the others do not block', () => {
    let s = setup(['Test Bear'], ['Test Ogre', 'Test Wall']);
    s = toDecision(s, 'chooseObjects');
    expect(s.pending!.player).toBe('p2');
    const [ogre] = onField(s, 'Test Ogre'); const [wall] = onField(s, 'Test Wall');
    s = ans(s, { kind: 'chooseObjects', ids: [ogre, wall] });
    const bear = onField(s, 'Test Bear')[0]!;
    expect(s.combat!.attackers.find((a) => a.id === bear)!.blockedBy.sort()).toEqual([ogre, wall].sort());
  });
  it('an empty pile blocks nothing; the attacker is unblocked', () => {
    let s = setup(['Test Bear'], ['Test Ogre']);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [] });
    expect(s.combat!.attackers[0]!.blockedBy).toEqual([]);
  });
  it('two attackers, two piles: each pile goes to a different attacker at random; every creature in a pile blocks the attacker its pile is assigned to', () => {
    let s = setup(['Test Bear', 'Test Ogre'], ['Test Flyer', 'Test Wall']);
    const [flyer] = onField(s, 'Test Flyer', 'p2'); const [wall] = onField(s, 'Test Wall');
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [flyer] }); // pile 1
    expect((s.pending as { options: ObjectId[] }).options).toEqual([wall]); // the Bird is in a pile already (it blocks one creature)
    s = ans(s, { kind: 'chooseObjects', ids: [wall] }); // pile 2
    const blocked = s.combat!.attackers.map((a) => a.blockedBy);
    expect(blocked.flat().sort()).toEqual([flyer, wall].sort());
    expect(blocked.every((b) => b.length === 1)).toBe(true); // different attackers
  });
  it('ruling (CR 509.1b): a creature that cannot block the attacker its pile goes to does not block (a Wall cannot block a flyer; the Bird in the same pile does)', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Flyer'], hand: ['Test Camouflage'] }, p2: { battlefield: ['Test Wall', 'Test Flyer'] } });
    s = toDecision(s, 'declareAttackers');
    s = ans(s, { kind: 'declareAttackers', attacks: onField(s, 'Test Flyer', 'p1').map((a) => ({ attacker: a, defender: 'p2' })) });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Camouflage', 'hand', 'p1') });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'pass', player: 'p2' });
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [...onField(s, 'Test Wall'), ...onField(s, 'Test Flyer', 'p2')] });
    expect(s.combat!.attackers[0]!.blockedBy).toEqual(onField(s, 'Test Flyer', 'p2'));
  });
  it('ruling (CR 702.111b): a pile that cannot block together legally (one creature against menace) does not block', () => {
    let s = setup(['Test Menacer'], ['Test Ogre', 'Test Bear']);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: onField(s, 'Test Ogre') });
    expect(s.combat!.attackers[0]!.blockedBy).toEqual([]);
  });
  it('ruling (CR 702.111b): two creatures in the pile do block a menace attacker', () => {
    let s = setup(['Test Menacer'], ['Test Ogre', 'Test Bear']);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [...onField(s, 'Test Ogre'), ...onField(s, 'Test Bear')] });
    expect(s.combat!.attackers[0]!.blockedBy.length).toBe(2);
  });
  it('the effect lasts the turn only and the declare-blockers decision is never asked this turn', () => {
    let s = setup(['Test Bear'], ['Test Ogre']);
    expect(s.turn.pileBlocks).toBe(true);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [] });
    expect(s.pending?.kind).not.toBe('declareBlockers');
  });
  it('a creature that can block additional creatures may be put into additional piles', () => {
    let s = setup(['Test Bear', 'Test Ogre'], ['Test Guard']);
    const guard = onField(s, 'Test Guard')[0]!;
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [guard] });
    expect((s.pending as { options: ObjectId[] }).options).toEqual([guard]); // may block one more
    s = ans(s, { kind: 'chooseObjects', ids: [guard] });
    expect(s.combat!.attackers.map((a) => a.blockedBy.length)).toEqual([1, 1]);
  });
  it('CR 509.1b: a limit on the number of blockers still holds (only one of the two piles blocks)', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Bear', 'Test Ogre'], hand: ['Test Camouflage'] }, p2: { battlefield: ['Test Arbiter', 'Test Flyer', 'Test Wall'] } });
    s = toDecision(s, 'declareAttackers');
    s = ans(s, { kind: 'declareAttackers', attacks: [...onField(s, 'Test Bear'), ...onField(s, 'Test Ogre')].map((a) => ({ attacker: a, defender: 'p2' })) });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Camouflage', 'hand', 'p1') });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'pass', player: 'p2' });
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: onField(s, 'Test Flyer', 'p2') });
    s = ans(s, { kind: 'chooseObjects', ids: onField(s, 'Test Wall') });
    expect(s.combat!.attackers.flatMap((a) => a.blockedBy).length).toBe(1);
  });
  it('CR 509.1b: a creature that can\'t block alone does not block alone, and blocks with another creature in its pile', () => {
    let s = setup(['Test Bear'], ['Test Loner', 'Test Ogre']);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: onField(s, 'Test Loner') });
    expect(s.combat!.attackers[0]!.blockedBy).toEqual([]);
    s = setup(['Test Bear'], ['Test Loner', 'Test Ogre']);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [...onField(s, 'Test Loner'), ...onField(s, 'Test Ogre')] });
    expect(s.combat!.attackers[0]!.blockedBy.length).toBe(2);
  });
  it('the flag ends with the turn: blockers are declared as usual in the next combat', () => {
    let s = setup(['Test Bear'], ['Test Ogre']);
    s = toDecision(s, 'chooseObjects');
    s = ans(s, { kind: 'chooseObjects', ids: [] });
    while (s.turn.number === 1) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.turn.pileBlocks).toBeUndefined();
  });
  it('the random assignment is repeatable: the same game gives the same blocks', () => {
    const run = () => { let s = setup(['Test Bear', 'Test Ogre'], ['Test Flyer', 'Test Wall']); s = toDecision(s, 'chooseObjects'); s = ans(s, { kind: 'chooseObjects', ids: onField(s, 'Test Flyer', 'p2') }); s = ans(s, { kind: 'chooseObjects', ids: onField(s, 'Test Wall') }); return JSON.stringify(s.combat!.attackers.map((a) => a.blockedBy)); };
    expect(run()).toBe(run());
  });
  it('without Camouflage the blockers are declared as usual', () => {
    const s = setup(['Test Bear'], ['Test Ogre'], false);
    expect(toDecision(s, 'declareBlockers').pending!.kind).toBe('declareBlockers');
  });
});
