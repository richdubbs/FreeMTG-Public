/**
 * CR 702.16e, 615.12 (cited from memory, unverified): a player's protection prevents the damage that sources with the stated quality would deal to them, so
 * damage that can't be prevented is dealt; CR 119.7, 120.3: damage dealt to a player whose life total can't change is still dealt (lifelink, "deals combat
 * damage to a player"). Real cards (Runed Halo, Excruciator, Teferi's Protection, Vampire Nighthawk from the fixture; Questing Beast and Leyline of
 * Punishment from the Scryfall index, oracle.ts).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { advanceTo, answer, castAuto, find, life, pass, scenario } from '../../m3/scenario';
import { resolveAll } from '../../m5/cr-examples/helpers';
import { def, defs, full } from './oracle';

function attackAlice(s0: GameState, names: string[]): GameState {
  let s = advanceTo(s0, 2, 'declareAttackers');
  while (s.pending?.kind !== 'declareAttackers') s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: names.map((n) => ({ attacker: find(s, n, 'battlefield'), defender: 'p1' as const })) });
  return advanceTo(s, 2, 'main2');
}
function haloNaming(name: string, p2: string[], extra: string[] = []): GameState {
  let s = scenario(['Runed Halo', 'Plains', ...p2.filter((n) => !extra.includes(n))], { defs: defs(...extra),
    p1: { hand: ['Runed Halo'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: p2 } });
  s = castAuto(s, 'Runed Halo');
  s = pass(pass(s));
  return answer(s, { kind: 'chooseName', name });
}

describe('CR 702.16e, 615.12: protection from a card name does not stop damage that can\'t be prevented', () => {
  it('the cards compile fully', () => {
    for (const n of ['Runed Halo', 'Excruciator', "Teferi's Protection", 'Questing Beast', 'Leyline of Punishment']) expect(full(def(n)), n).toBe(true);
  });
  it('Runed Halo naming Excruciator ("can\'t be prevented"): Alice takes the 7', () => {
    expect(life(attackAlice(haloNaming('Excruciator', ['Excruciator']), ['Excruciator']), 'p1')).toBe(13);
  });
  it('Runed Halo naming Hill Giant: the Giant\'s damage is still stopped (control)', () => {
    expect(life(attackAlice(haloNaming('Hill Giant', ['Hill Giant']), ['Hill Giant']), 'p1')).toBe(20);
  });
  it('Runed Halo naming Hill Giant under Leyline of Punishment: Alice takes the 3', () => {
    expect(life(attackAlice(haloNaming('Hill Giant', ['Hill Giant', 'Leyline of Punishment'], ['Leyline of Punishment']), ['Hill Giant']), 'p1')).toBe(17);
  });
});

describe('CR 702.16e, 615.12, 119.7: Teferi\'s Protection against Questing Beast and Vampire Nighthawk', () => {
  it('the damage is dealt but Alice\'s life does not change; Bob gains 2 from lifelink', () => {
    let s = scenario(["Teferi's Protection", 'Plains', 'Vampire Nighthawk'], { defs: defs('Questing Beast'),
      p1: { hand: ["Teferi's Protection"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Questing Beast', 'Vampire Nighthawk'] } });
    s = resolveAll(castAuto(s, "Teferi's Protection"));
    s = attackAlice(s, ['Questing Beast', 'Vampire Nighthawk']);
    expect([life(s, 'p1'), life(s, 'p2')]).toEqual([20, 22]);
  });
});
