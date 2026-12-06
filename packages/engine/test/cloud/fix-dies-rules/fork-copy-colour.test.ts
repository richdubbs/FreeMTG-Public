/**
 * CR 707.9b, 707.10c, 115.1, 702.16b (cited from memory, unverified): Fork's copy is red as its new targets are chosen, so a creature with protection from red
 * is not a legal new target and one with protection from blue (the original's colour) is. Real cards: Unsummon, Fork, Galina's Knight, Hill Giant (fixture),
 * Karoo Meerkat (Scryfall index, oracle.ts).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, castAuto, find, pass, scenario } from '../../m3/scenario';
import { def, defs, full } from './oracle';

function forkedUnsummon(): { s: GameState; knight: string; meerkat: string; giant: string } {
  let s = scenario(['Unsummon', 'Fork', "Galina's Knight", 'Hill Giant', 'Island', 'Mountain'], { defs: defs('Karoo Meerkat'),
    p1: { hand: ['Unsummon', 'Fork'], battlefield: ['Island', 'Mountain', 'Mountain'] }, p2: { battlefield: ["Galina's Knight", 'Hill Giant', 'Karoo Meerkat'] } });
  const giant = find(s, 'Hill Giant', 'battlefield');
  const knight = find(s, "Galina's Knight", 'battlefield');
  const meerkat = find(s, 'Karoo Meerkat', 'battlefield');
  s = castAuto(s, 'Unsummon', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] }] });
  s = castAuto(s, 'Fork', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack[0]! }] }] });
  s = pass(pass(s)); // Fork resolves
  s = answer(s, { kind: 'yesNo', yes: true }); // choose new targets for the copy
  return { s, knight, meerkat, giant };
}

describe('CR 707.10c: Fork\'s red copy chooses its new targets as a red spell', () => {
  it('the cards compile fully', () => {
    for (const n of ['Fork', 'Unsummon', "Galina's Knight", 'Karoo Meerkat']) expect(full(def(n)), n).toBe(true);
  });
  it('protection from red is not offered; protection from blue is', () => {
    const { s, knight, meerkat, giant } = forkedUnsummon();
    expect(s.pending?.kind).toBe('chooseTargets');
    const offered = (s.pending as unknown as { objects: string[] }).objects;
    expect(offered).not.toContain(knight);
    expect(offered).toContain(meerkat);
    expect(offered).toContain(giant); // the unchanged target may stay
  });
  it('the red copy aimed at Karoo Meerkat returns it to its owner\'s hand', () => {
    const r = forkedUnsummon();
    let s = answer(r.s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: r.meerkat }] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.hand.p2!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Karoo Meerkat');
  });
});
