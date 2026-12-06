/**
 * edh-j-358: Magnetic Web's requirements played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites are from memory: unverified.
 *
 *   CR 508.1d, 506.4   "If a creature with a magnet counter on it attacks, all creatures with magnet counters on them attack if able."
 *   CR 509.1c          "Whenever a creature with a magnet counter on it attacks, all creatures with magnet counters on them block that creature this turn if able."
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer, find, scenario } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';

const WEB = card('Test Lodestone', 'Artifact', 'If a creature with a magnet counter on it attacks, all creatures with magnet counters on them attack if able.\nWhenever a creature with a magnet counter on it attacks, all creatures with magnet counters on them block that creature this turn if able.\n{1}, {T}: Put a magnet counter on target creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const MAG = { name: 'Test Bear', counters: { magnet: 1 } };

describe('Magnetic Web (CR 508.1d, 506.4, 509.1c)', () => {
  it('is full', () => expect(full(WEB)).toBe(true));
  const setup = (p1: (string | typeof MAG)[], p2: (string | typeof MAG)[]) => scenario([], { defs: [WEB, BEAR, OGRE], p1: { battlefield: ['Test Lodestone', ...p1] }, p2: { battlefield: p2 } });
  const ids = (s: GameState, name: string, who: 'p1' | 'p2'): ObjectId[] => s.zones.battlefield.filter((x) => s.objects[x]!.defId === name && s.objects[x]!.controller === who);

  it('once one creature with a magnet counter attacks, the other must attack too; a creature without a counter stays free', () => {
    const s0 = setup([MAG, MAG, 'Test Ogre'], []);
    const [a, b] = ids(s0, 'Test Bear', 'p1') as [ObjectId, ObjectId];
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p1');
    const d = toDeclareAttackers(s0);
    expect(() => declareAttackers(d, [[a]])).toThrow(/attack/i);
    expect(() => declareAttackers(d, [[a], [ogre]])).toThrow(/attack/i);
    expect(declareAttackers(d, [[a], [b]]).pending?.kind).not.toBe('declareAttackers');
    expect(declareAttackers(d, [[ogre]]).pending?.kind).not.toBe('declareAttackers'); // no magnet creature attacks: no requirement (the condition is false)
    expect(declareAttackers(d, []).pending?.kind).not.toBe('declareAttackers');
  });
  it('negative: without a second counter the lone creature may attack by itself, and a counterless Bear imposes nothing', () => {
    const s0 = setup([MAG, 'Test Bear'], []);
    const [a, b] = ids(s0, 'Test Bear', 'p1') as [ObjectId, ObjectId];
    const d = toDeclareAttackers(s0);
    const withCounter = s0.objects[a]!.counters['magnet'] === 1 ? a : b;
    const plain = withCounter === a ? b : a;
    expect(declareAttackers(d, [[withCounter]]).pending?.kind).not.toBe('declareAttackers');
    expect(declareAttackers(d, [[plain]]).pending?.kind).not.toBe('declareAttackers');
  });
  it('the defender\'s creatures with magnet counters must block the attacker that has one; creatures without one are free', () => {
    const s0 = setup([MAG], [MAG, 'Test Ogre']);
    const att = ids(s0, 'Test Bear', 'p1')[0]!;
    let s = declareAttackers(toDeclareAttackers(s0), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers', 30);
    const mag = ids(s, 'Test Bear', 'p2')[0]!;
    const ogre = ids(s, 'Test Ogre', 'p2')[0]!;
    expect(() => answer(s, { kind: 'declareBlockers', blocks: [] })).toThrow(/block/i);
    expect(() => answer(s, { kind: 'declareBlockers', blocks: [{ blocker: ogre, attacker: att }] })).toThrow(/block/i); // the magnet creature must still block
    expect(answer(s, { kind: 'declareBlockers', blocks: [{ blocker: mag, attacker: att }] }).pending?.kind).not.toBe('declareBlockers');
    void toDeclareBlockers;
  });
  it('negative: a defender\'s creature without a magnet counter is not required to block', () => {
    const s0 = setup([MAG], ['Test Ogre']);
    const att = ids(s0, 'Test Bear', 'p1')[0]!;
    let s = declareAttackers(toDeclareAttackers(s0), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers', 30);
    expect(answer(s, { kind: 'declareBlockers', blocks: [] }).pending?.kind).not.toBe('declareBlockers');
  });
});
