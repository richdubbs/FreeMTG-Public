/**
 * edh-j-664: Centaur of Attention's wordings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the card's own wordings), in
 * four-player games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 706.1, 706.2   "When this creature enters, roll five six-sided dice and store those results on it." (the results are noted on the permanent, in addition to ones already there)
 *   CR 706.2, 706.6   "At the beginning of combat on your turn, you may reroll any number of this creature's stored results." (the chosen results are replaced by new rolls, the others stay)
 *   CR 611.3a, 613.4c "This creature gets +X/+X, where X is the greatest number of stored results on it of the same value." (rulings 2022-10-07: 1, 1, 3, 3, 4 is +2/+2)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { answer as manswer, mpScenario, pass as mpass, passUntil } from '../../m12/rules/helpers';
import { card, full, pt } from '../cmd3/helpers';
import { cast, resolveAll } from '../cmd3/helpers';

const CENTAUR = card('Test Dice Centaur', 'Creature — Centaur', [
  'When this creature enters, roll five six-sided dice and store those results on it.',
  'At the beginning of combat on your turn, you may reroll any number of this creature\'s stored results.',
  'This creature gets +X/+X, where X is the greatest number of stored results on it of the same value.',
].join('\n'), ['3', '3'], '{0}');
const TWICE = card('Test Dice Twice', 'Creature — Centaur', [
  'When this creature enters, roll two six-sided dice and store those results on it.',
  'When this creature enters, roll three six-sided dice and store those results on it.',
  'This creature gets +X/+X, where X is the greatest number of stored results on it of the same value.',
].join('\n'), ['1', '1'], '{0}');
const BEAR = card('Test Dice Bear', 'Creature — Bear', '', ['2', '2']);

const on = (s: GameState, name: string, p = 'p1'): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p)!;
const stored = (s: GameState, id: ObjectId): number[] => (s.objects[id]!.storedDice ?? []).map((d) => d.result);
const biggest = (xs: number[]): number => Math.max(0, ...[...new Set(xs)].map((v) => xs.filter((x) => x === v).length));
const game = (hand: string[] = ['Test Dice Centaur']): GameState => mpScenario({
  defs: [CENTAUR, TWICE, BEAR],
  zones: { p1: { hand, battlefield: ['Test Dice Bear'] }, p2: { battlefield: ['Test Dice Bear'] } },
});
const withStored = (results: number[]): GameState => {
  const s = mpScenario({ defs: [CENTAUR, TWICE, BEAR], zones: { p1: { battlefield: ['Test Dice Centaur', 'Test Dice Bear'] }, p2: { battlefield: ['Test Dice Centaur'] } } });
  s.objects[on(s, 'Test Dice Centaur')]!.storedDice = results.map((result) => ({ sides: 6, result }));
  return s;
};

describe('compiles full', () => {
  it('Centaur of Attention wordings', () => {
    expect(full(CENTAUR)).toBe(true);
    expect(full(TWICE)).toBe(true);
  });
});

describe('CR 706.2, 611.3a: +X/+X for the greatest number of stored results of the same value', () => {
  it('ruling 2022-10-07: 1, 1, 3, 3, 4 is +2/+2; five of a kind is +5/+5; all different is +1/+1; none is +0/+0', () => {
    expect(pt(withStored([1, 1, 3, 3, 4]), on(withStored([1, 1, 3, 3, 4]), 'Test Dice Centaur'))).toBe('5/5');
    const five = withStored([6, 6, 6, 6, 6]);
    expect(pt(five, on(five, 'Test Dice Centaur'))).toBe('8/8');
    const diff = withStored([1, 2, 3, 4, 5]);
    expect(pt(diff, on(diff, 'Test Dice Centaur'))).toBe('4/4');
    const none = withStored([]);
    expect(pt(none, on(none, 'Test Dice Centaur'))).toBe('3/3');
  });
  it('negative: it reads its own results only (the opponent\'s copy and other creatures are unchanged)', () => {
    const s = withStored([2, 2, 2, 5, 5]);
    expect(pt(s, on(s, 'Test Dice Centaur'))).toBe('6/6');
    expect(pt(s, on(s, 'Test Dice Centaur', 'p2'))).toBe('3/3');
    expect(pt(s, on(s, 'Test Dice Bear'))).toBe('2/2');
  });
  it('the value does not matter, only how many match (more than five results are all considered)', () => {
    const s = withStored([1, 1, 3, 3, 4, 3, 3]);
    expect(pt(s, on(s, 'Test Dice Centaur'))).toBe('7/7');
  });
});

describe('CR 706.1, 706.2: roll N six-sided dice and store those results on it', () => {
  it('entering stores five results of 1 to 6 on the permanent and it gets the matching bonus', () => {
    const s = resolveAll(cast(game(), 'Test Dice Centaur'));
    const id = on(s, 'Test Dice Centaur');
    const r = stored(s, id);
    expect(r).toHaveLength(5);
    expect(r.every((x) => Number.isInteger(x) && x >= 1 && x <= 6)).toBe(true);
    expect(pt(s, id)).toBe(`${3 + biggest(r)}/${3 + biggest(r)}`);
    expect(s.log.filter((l) => /rolls a d6/.test(l.text))).toHaveLength(5);
  });
  it('ruling 2022-10-07: a second instruction adds more results, it does not replace the first', () => {
    const s = resolveAll(cast(game(['Test Dice Twice']), 'Test Dice Twice'));
    const id = on(s, 'Test Dice Twice');
    expect(stored(s, id)).toHaveLength(5);
    expect(pt(s, id)).toBe(`${1 + biggest(stored(s, id))}/${1 + biggest(stored(s, id))}`);
  });
  it('negative: nothing is stored on the other creatures', () => {
    const s = resolveAll(cast(game(), 'Test Dice Centaur'));
    expect(s.objects[on(s, 'Test Dice Bear')]!.storedDice).toBeUndefined();
    expect(s.objects[on(s, 'Test Dice Bear', 'p2')]!.storedDice).toBeUndefined();
  });
});

/** Plays to the beginning of combat of p1's turn and answers the reroll: the indexes to reroll (none: decline the may). */
function atCombat(s0: GameState, pick: string[] | 'decline'): GameState {
  let s = passUntil(s0, (x) => x.turn.step === 'beginCombat' && x.zones.stack.length > 0, 'the beginning of combat trigger');
  for (let i = 0; i < 40 && s.pending !== null && s.pending !== undefined; i++) {
    const p = s.pending;
    let a: DecisionAnswer;
    if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: pick !== 'decline' };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: pick === 'decline' ? [] : pick };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}`);
    s = manswer(s, a);
  }
  return s;
}

describe('CR 706.1, 706.6: rerolling several results is one roll instruction', () => {
  it('the chosen results are rolled together: one "rolls N d6" instruction, and the new Pump reads the new results', () => {
    const s = atCombat(withStored([1, 2, 3, 4, 5]), ['0', '1', '2']);
    const r = stored(s, on(s, 'Test Dice Centaur'));
    expect([r[3], r[4]]).toEqual([4, 5]);
    expect(pt(s, on(s, 'Test Dice Centaur'))).toBe(`${3 + biggest(r)}/${3 + biggest(r)}`);
    expect(s.log.filter((l) => /rerolls a stored result/.test(l.text))).toHaveLength(3);
    expect(s.log.filter((l) => /rolls a d6: /.test(l.text))).toHaveLength(3);
  });
});

describe('CR 706.2, 706.6: you may reroll any number of the stored results', () => {
  it('the chosen results are rerolled (new d6 rolls) and the others keep their value', () => {
    const s0 = withStored([1, 2, 3, 4, 5]);
    const s = atCombat(s0, ['0', '3']);
    const r = stored(s, on(s, 'Test Dice Centaur'));
    expect(r).toHaveLength(5);
    expect([r[1], r[2], r[4]]).toEqual([2, 3, 5]);
    expect(r.every((x) => x >= 1 && x <= 6)).toBe(true);
    expect(s.log.filter((l) => /rerolls a stored result/.test(l.text))).toHaveLength(2);
  });
  it('choosing none rerolls nothing; declining the may rerolls nothing', () => {
    const none = atCombat(withStored([1, 2, 3, 4, 5]), []);
    expect(stored(none, on(none, 'Test Dice Centaur'))).toEqual([1, 2, 3, 4, 5]);
    const declined = atCombat(withStored([1, 2, 3, 4, 5]), 'decline');
    expect(stored(declined, on(declined, 'Test Dice Centaur'))).toEqual([1, 2, 3, 4, 5]);
  });
  it('negative: only your own turn (the opponent\'s copy is not rerolled at the beginning of your combat)', () => {
    const s0 = withStored([1, 2, 3, 4, 5]);
    s0.objects[on(s0, 'Test Dice Centaur', 'p2')]!.storedDice = [1, 2, 3].map((result) => ({ sides: 6, result }));
    const s = atCombat(s0, ['0', '1', '2', '3', '4']);
    expect(stored(s, on(s, 'Test Dice Centaur', 'p2'))).toEqual([1, 2, 3]);
  });
});
