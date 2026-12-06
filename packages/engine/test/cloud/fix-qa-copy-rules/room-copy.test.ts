/**
 * CR 709.5, 709.5b, 709.5d, 709.5e: a permanent that enters as a copy of a Room permanent is a Room with both halves (the halves are copiable values); it was
 * not cast as a half, so both its doors are locked (the unlocked designations are not copied); its controller can unlock them.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, castAuto, find, legal, life, pass, scenario } from '../../m3/scenario';

function room(left: [string, string, string], right: [string, string, string]): CardDef {
  return compileCard({
    name: `${left[0]} // ${right[0]}`, layout: 'split', type_line: 'Enchantment — Room // Enchantment — Room', mana_cost: `${left[1]} // ${right[1]}`, colors: [],
    card_faces: [
      { name: left[0], type_line: 'Enchantment — Room', mana_cost: left[1], oracle_text: left[2] },
      { name: right[0], type_line: 'Enchantment — Room', mana_cost: right[1], oracle_text: right[2] },
    ],
  } as unknown as OracleCard);
}
const STUDY = room(['Test Study', '{W}', 'When you unlock this door, you gain 3 life.'], ['Test Gallery', '{2}{W}', 'Creatures you control get +1/+0.\nWhen you unlock this door, draw a card.']);
const MIMIC = compileCard({ name: 'Test Mimic', layout: 'normal', mana_cost: '{1}', type_line: 'Creature — Shapeshifter', colors: [], power: '0', toughness: '0',
  oracle_text: 'You may have Test Mimic enter as a copy of any nonland permanent on the battlefield.' } as OracleCard);
const plains = (n: number) => Array.from({ length: n }, () => 'Plains');

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 20; guard++) {
    const k = s.pending.kind;
    if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (k === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else break;
  }
  return s;
}
const unlocks = (s: GameState, player = 'p1') => legal(s, player, 'special').filter((a) => a.action.type === 'special' && a.action.kind === 'unlock');

function copyRoom(): { s: GameState; mimic: ObjectId } {
  const s0 = scenario([], { defs: [STUDY, MIMIC], p1: { hand: ['Test Mimic'], battlefield: plains(6) }, p2: { battlefield: [STUDY.name] } });
  const room0 = find(s0, STUDY.name, 'battlefield', 'p2');
  const s1 = { ...s0, objects: { ...s0.objects, [room0]: { ...s0.objects[room0]!, unlocked: [0] } } } as GameState; // its left door was cast
  let s = settle(castAuto(s1, 'Test Mimic'));
  s = pass(pass(s));
  expect(s.pending?.kind, s.log.slice(-4).map((l) => l.text).join(" | ")).toBe("chooseObjects");
  expect((s.pending as any).options).toContain(room0);
  s = settle(answer(s, { kind: 'chooseObjects', ids: [room0] }));
  return { s, mimic: find(s, 'Test Mimic', 'battlefield') };
}

describe('a copy of a Room permanent', () => {
  it('is offered, and enters as a Room with both doors locked: no name, Enchantment — Room, not a creature, so it survives', () => {
    const { s, mimic } = copyRoom();
    expect(s.objects[mimic]!.unlocked).toBeUndefined();
    expect(getChars(s, mimic)).toMatchObject({ name: '', manaCost: null, types: ['Enchantment'], subtypes: ['Room'] });
    expect(s.zones.battlefield).toContain(mimic);
  });

  it('its controller can unlock its doors (CR 709.5e); the unlocked door has its name and its "when you unlock this door" ability triggers', () => {
    const { s: s0, mimic } = copyRoom();
    const labels = unlocks(s0).filter((a) => a.object === mimic).map((a) => a.label).sort();
    expect(labels).toEqual(['Unlock Test Gallery ({2}{W})', 'Unlock Test Study ({W})']);
    const la = unlocks(s0).find((a) => a.object === mimic && (a.action as any).door === 0)!;
    let s = settle(act(s0, la.action));
    expect(s.objects[mimic]!.unlocked).toEqual([0]);
    expect(getChars(s, mimic).name).toBe('Test Study');
    const before = life(s, 'p1');
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = settle(pass(s));
    expect(life(s, 'p1')).toBe(before + 3);
  });
});
