/**
 * "Create a token that's a copy of target permanent" (Mythos of Illuna) on a Room (CR 707.2, 709.5b, 709.5d): the token is a Room with both halves (the
 * halves are copiable values); it was not cast, so it enters with both doors locked (the original's unlocked doors are not copied); its controller can
 * unlock either door, and the door's "when you unlock this door" ability triggers. Before, the spell was resolved by hand ("copying a split permanent is
 * not automated yet") and the manual tools offered only a token copy of a creature.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { getChars } from '../../src/rules/characteristics';
import { act, answer, castAuto, find, legal, life, pass, scenario } from '../m3/scenario';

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
const MYTHOS = compileCard({ name: 'Test Mythos', layout: 'normal', mana_cost: '{1}', type_line: 'Sorcery', colors: [], oracle_text: "Create a token that's a copy of target permanent." } as OracleCard);
const plains = (n: number) => Array.from({ length: n }, () => 'Plains');

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 20; guard++) {
    const k = s.pending.kind;
    if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (k === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (k === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, STUDY.name, 'battlefield', 'p2') }] });
    else break;
  }
  return s;
}

function copyRoom(): { s: GameState; token: string } {
  const s0 = scenario([], { defs: [STUDY, MYTHOS], p1: { hand: ['Test Mythos'], battlefield: plains(6), library: plains(3) }, p2: { battlefield: [STUDY.name] } });
  const room0 = find(s0, STUDY.name, 'battlefield', 'p2');
  const s1 = { ...s0, objects: { ...s0.objects, [room0]: { ...s0.objects[room0]!, unlocked: [0] } } } as GameState; // its left door was cast
  let s = settle(castAuto(s1, 'Test Mythos'));
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  expect(s.pending?.kind, s.log.slice(-4).map((l) => l.text).join(' | ')).toBe('priority');
  const token = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.kind === 'token');
  expect(token, s.log.slice(-6).map((l) => l.text).join(' | ')).toBeDefined();
  return { s, token: token! };
}

describe('a token copy of a Room permanent (Mythos of Illuna)', () => {
  it('is created without a by-hand resolution, as a Room with both doors locked', () => {
    const { s, token } = copyRoom();
    expect(s.objects[token]!.unlocked ?? []).toEqual([]);
    expect(getChars(s, token)).toMatchObject({ name: '', manaCost: null, types: ['Enchantment'], subtypes: ['Room'] });
    expect(s.objects[find(s, STUDY.name, 'battlefield', 'p2')]!.unlocked).toEqual([0]); // the original keeps its own unlocked door
  });

  it('its controller can unlock either door; unlocking Test Study names it and its unlock trigger gains 3 life', () => {
    const { s: s0, token } = copyRoom();
    const unlocks = legal(s0, 'p1', 'special').filter((a) => a.action.type === 'special' && a.action.kind === 'unlock' && a.object === token);
    expect(unlocks.map((a) => a.label).sort()).toEqual(['Unlock Test Gallery ({2}{W})', 'Unlock Test Study ({W})']);
    let s = settle(act(s0, unlocks.find((a) => (a.action as { door?: number }).door === 0)!.action));
    expect(s.objects[token]!.unlocked).toEqual([0]);
    expect(getChars(s, token).name).toBe('Test Study');
    const before = life(s, 'p1');
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = settle(pass(s));
    expect(life(s, 'p1')).toBe(before + 3);
  });
});
