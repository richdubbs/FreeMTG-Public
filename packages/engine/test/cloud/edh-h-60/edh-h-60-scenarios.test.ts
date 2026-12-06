/**
 * Commander group F, third wave, part 20, round edh-h-60 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names, the card's wording, design 6.10), with its negative cases. CR cites from memory (unverified).
 *
 *   CR 702.37e, 116.2b, 118.7   "All morph costs cost {2} more." (Exiled Doomsayer): the cost of turning a face-down permanent face up for its morph cost, for every player; not the
 *                               {3} of casting it face down, not a disguise cost, not a spell's cost
 *   CR 120.1, 613.4b, 611.2c    "When ~ dies, the base power and toughness of each creature that dealt damage to it this turn become 0/2." (Brine Hag)
 *   CR 107.3a, 106.6, 700.2     "Spend only white mana on X." after every mode of a modal activated ability (Atalya, Samite Master)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type CardDef, type GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { turnFaceUpProcedures } from '../../../src/core/special/turn-face-up';
import { castFaceDown, faceDownOf, resolveTop, scenario, synthetic, turnUpActions } from '../../m6/face-down/support';
import { act as actR4, activations, card as cardR4, drive as driveR4, full as fullR4, lifeOf, resolveAll as resolveAllR4, scenario as scenarioR4 } from '../r4-cost/support';

const SAYER = synthetic('Test Doomsayer', 'Creature — Human Cleric', '{0}', 'All morph costs cost {2} more.', { power: '1', toughness: '2' });
const MORPH = synthetic('Test Lurker', 'Creature — Beast', '{4}{G}', 'Morph {1}{G}', { power: '4', toughness: '4' });
const MEGA = synthetic('Test Grower', 'Creature — Beast', '{4}{G}', 'Megamorph {G}', { power: '3', toughness: '3' });
const MASK = synthetic('Test Masked', 'Creature — Rogue', '{4}{G}', 'Disguise {1}{G}', { power: '2', toughness: '2' });

/** p1 casts `name` face down (three Forests pay it) with `forests` more untapped; `sayer` says who controls a Doomsayer. */
const board = (name: string, via: 'morph' | 'disguise', forests: number, sayer?: 'p1' | 'p2'): GameState => {
  const s = scenario(['Forest'], { defs: [SAYER, MORPH, MEGA, MASK], p1: { hand: [name], battlefield: [...(Array(3 + forests).fill('Forest') as string[]), ...(sayer === 'p1' ? ['Test Doomsayer'] : [])] }, p2: { battlefield: sayer === 'p2' ? ['Test Doomsayer'] : [] } });
  return resolveTop(castFaceDown(s, name, via));
};
const faceUpCost = (s: GameState): string => JSON.stringify(turnFaceUpProcedures(s, faceDownOf(s, 'p1')[0]!).map((p) => p.cost));
const G = { kind: 'colored', color: 'G' };

describe('CR 702.37e, 116.2b, 118.7: "All morph costs cost {2} more."', () => {
  it('is automated: a cost modifier of the morph cost of the turn-face-up action, for every player', () => {
    expect(SAYER.automation.level).toBe('full');
    expect(JSON.stringify(SAYER.faces[0]!.abilities)).toContain('{"s":"costMod","applies":{"morph":true,"caster":"any"},"change":{"kind":"increase","generic":2}}');
  });
  it('a morph cost {1}{G} is {3}{G} while it is on the battlefield: payable with four Forests, not with two', () => {
    const s = board('Test Lurker', 'morph', 4, 'p1');
    expect(faceUpCost(s)).toBe(JSON.stringify([{ mana: [{ kind: 'generic', amount: 3 }, G] }]));
    expect(turnUpActions(s)).toHaveLength(1);
    expect(turnUpActions(board('Test Lurker', 'morph', 2, 'p1'))).toHaveLength(0);
  });
  it('ALL morph costs: an opponent\'s Doomsayer raises yours too; a megamorph cost is a morph cost (CR 702.37b): {G} becomes {2}{G}', () => {
    expect(faceUpCost(board('Test Lurker', 'morph', 4, 'p2'))).toBe(JSON.stringify([{ mana: [{ kind: 'generic', amount: 3 }, G] }]));
    expect(faceUpCost(board('Test Grower', 'morph', 3, 'p1'))).toBe(JSON.stringify([{ mana: [{ kind: 'generic', amount: 2 }, G] }]));
  });
  it('negative: without it the cost is the printed {1}{G}; the face-down cast still costs {3} (three Forests paid it with the Doomsayer out); a disguise cost is not a morph cost', () => {
    const plain = board('Test Lurker', 'morph', 2);
    expect(faceUpCost(plain)).toBe(JSON.stringify([{ mana: [{ kind: 'generic', amount: 1 }, G] }]));
    expect(turnUpActions(plain)).toHaveLength(1);
    expect(faceDownOf(board('Test Lurker', 'morph', 0, 'p1'), 'p1')).toHaveLength(1);
    expect(faceUpCost(board('Test Masked', 'disguise', 2, 'p1'))).toBe(JSON.stringify([{ mana: [{ kind: 'generic', amount: 1 }, G] }]));
  });
});

// ---- "Spend only white mana on X." after every mode (Atalya, Samite Master) ---------------------------------------------------------------------------------

describe('CR 107.3a, 106.6, 700.2: "{X}, {T}: Choose one -- • Prevent the next X damage that would be dealt to target creature this turn. Spend only white mana on X. • You gain X life. Spend only white mana on X."', () => {
  const HEALER: CardDef = cardR4('Test Healer', 'Legendary Creature — Human Cleric', '{X}, {T}: Choose one —\n• Prevent the next X damage that would be dealt to target creature this turn. Spend only white mana on X.\n• You gain X life. Spend only white mana on X.', '{0}', ['2', '3']);
  const board = (lands: string[]): GameState => scenarioR4(['Plains', 'Mountain'], { defs: [HEALER], p1: { battlefield: ['Test Healer', ...lands] } });
  /** Activate, choose the second mode (gain life); returns the state at the X choice. */
  const toX = (s0: GameState): GameState => {
    let s = actR4(s0, activations(s0, 'Test Healer')[0]!.action);
    for (let i = 0; i < 4 && s.pending && s.pending.kind === 'chooseOption'; i++) s = driveStep(s);
    return s;
  };
  const driveStep = (s: GameState): GameState => {
    const d = s.pending!;
    if (d.kind !== 'chooseOption') return s;
    return actR4(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseOption', ids: [d.options[1]!.id] } } as never);
  };
  it('is automated: one restriction of the cost (spendOnlyX white), the modes without the sentence', () => {
    expect(fullR4(HEALER)).toBe(true);
    const json = JSON.stringify(HEALER.faces[0]!.abilities);
    expect(json).toContain('"spendOnlyX":"W"');
    expect((json.match(/"op":"manual"/g) ?? []).length).toBe(0);
  });
  it('X can be as large as the white mana you have: two Plains and three Mountains allow X = 2 at most', () => {
    const s = toX(board(['Plains', 'Plains', 'Mountain', 'Mountain', 'Mountain']));
    if (s.pending?.kind !== 'chooseNumber') throw new Error(`expected an X choice, got ${s.pending?.kind}`);
    expect(s.pending.max).toBe(2);
  });
  it('the second mode with X = 2 paid from two Plains: you gain 2 life', () => {
    const s0 = board(['Plains', 'Plains', 'Mountain']);
    let s = actR4(s0, activations(s0, 'Test Healer')[0]!.action);
    s = resolveAllR4(driveR4(s, { options: [[(s.pending as { options: { id: string }[] }).options[1]!.id]], x: [2] }));
    expect(lifeOf(s, 'p1')).toBe(22);
  });
  it('negative: with no white mana only X = 0 can be announced', () => {
    const s = toX(board(['Mountain', 'Mountain']));
    if (s.pending?.kind === 'chooseNumber') expect(s.pending.max).toBe(0);
    else expect(lifeOf(resolveAllR4(driveR4(s)), 'p1')).toBe(20);
  });
});

// ---- "each creature that dealt damage to it this turn" (Brine Hag) --------------------------------------------------------------------------------------------
describe('CR 120.1, 613.4b, 611.2a, 611.2c, 603.10a: "When ~ dies, the base power and toughness of each creature that dealt damage to it this turn become 0/2."', () => {
  const HAG = cardR4('Test Brine Witch', 'Creature — Hag', 'When this creature dies, the base power and toughness of each creature that dealt damage to it this turn become 0/2.', '{0}', ['2', '2']);
  const ARCHER = cardR4('Test Archer', 'Creature — Archer', '{0}: This creature deals 1 damage to target creature.', '{0}', ['3', '3']);
  const OX = cardR4('Test Ox', 'Creature — Ox', '', '{0}', ['4', '4']);
  const defs = [HAG, ARCHER, OX];
  const onField = (s: GameState, name: string, p: 'p1' | 'p2'): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p);
  const ptOf = (s: GameState, id: string): string => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; };
  /** p2's `shooters` (indices of its Archers) each deal 1 damage to the Hag; two shots kill it. */
  const shoot = (s0: GameState, shooters: number[]): GameState => {
    let s = s0;
    const hag = onField(s, 'Test Brine Witch', 'p1')[0]!;
    for (let i = 0; i < 4 && s.pending?.kind === 'priority' && s.pending.player !== 'p2'; i++) s = actR4(s, { type: 'pass', player: s.pending.player });
    for (const k of shooters) {
      const archer = onField(s, 'Test Archer', 'p2')[k]!;
      const a = legalActions(s, 'p2').find((x) => x.kind === 'activate' && x.object === archer)!;
      s = resolveAllR4(driveR4(actR4(s, a.action), { targets: [[{ kind: 'object', id: hag }]] }));
      for (let i = 0; i < 4 && s.pending?.kind === 'priority' && s.pending.player !== 'p2'; i++) s = actR4(s, { type: 'pass', player: s.pending.player });
    }
    return resolveAllR4(s);
  };
  const board = (): GameState => scenarioR4([], { defs, p1: { battlefield: ['Test Brine Witch', 'Test Ox'] }, p2: { battlefield: ['Test Archer', 'Test Archer', 'Test Archer', 'Test Ox'] } });
  it('is automated: a resolved effect with no duration on the creatures that dealt damage to the source this turn', () => {
    expect(fullR4(HAG)).toBe(true);
    expect(JSON.stringify(HAG.faces[0]!.abilities)).toContain('"affects":{"ref":"each","filter":{"types":["Creature"],"dealtDamageToSourceThisTurn":true}},"mods":[{"layer":"7b","power":0,"toughness":2}]');
  });
  it('the two creatures that dealt damage to it this turn become 0/2; the Archer that did not, and the other creatures, keep their size', () => {
    const s = shoot(board(), [0, 1]);
    expect(onField(s, 'Test Brine Witch', 'p1')).toEqual([]);
    const archers = onField(s, 'Test Archer', 'p2');
    expect(archers.map((id) => ptOf(s, id))).toEqual(['0/2', '0/2', '3/3']);
    expect(ptOf(s, onField(s, 'Test Ox', 'p1')[0]!)).toBe('4/4');
    expect(ptOf(s, onField(s, 'Test Ox', 'p2')[0]!)).toBe('4/4');
  });
  it('one creature dealing both points of damage: only that one becomes 0/2', () => {
    const s = shoot(board(), [2, 2]);
    expect(onField(s, 'Test Archer', 'p2').map((id) => ptOf(s, id))).toEqual(['3/3', '3/3', '0/2']);
  });
  it('negative: damaged but not dead, nothing changes (the ability triggers only when it dies)', () => {
    const s = shoot(board(), [0]);
    expect(onField(s, 'Test Brine Witch', 'p1').length).toBe(1);
    expect(onField(s, 'Test Archer', 'p2').map((id) => ptOf(s, id))).toEqual(['3/3', '3/3', '3/3']);
  });
});
