/**
 * The legend rule compares the names the permanents have now, after effects that rename them (CR 704.5j, 201.2, 613.1d; cited from memory): Honest Work's
 * "named Humble Merchant".
 */
import { describe, expect, it } from 'vitest';
import { castAuto, find, pass, put, scenario } from '../m3/scenario';
import { tweak } from '../m4/helpers';
import { resolveAll, target } from '../m5/cr-examples/helpers';

const IS = Array<string>(9).fill('Island');

describe('legend rule with renamed permanents', () => {
  it('two legendary permanents both renamed Humble Merchant: the controller keeps one', () => {
    let s = scenario(['Honest Work', 'Isamaru, Hound of Konda', 'Akroma, Vision of Ixidor', 'Island'], {
      p1: { hand: ['Honest Work', 'Honest Work'], battlefield: IS }, p2: { battlefield: ['Isamaru, Hound of Konda', 'Akroma, Vision of Ixidor'] } });
    s = resolveAll(castAuto(s, 'Honest Work', { answers: [target(find(s, 'Isamaru, Hound of Konda', 'battlefield'))] }));
    s = resolveAll(castAuto(s, 'Honest Work', { answers: [target(find(s, 'Akroma, Vision of Ixidor', 'battlefield'))] }));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending?.player).toBe('p2');
    expect(s.pending?.prompt).toMatch(/named Humble Merchant/);
  });

  // (Honest Work enchants a creature an opponent controls, so taking that creature with Control Magic puts the Aura into the graveyard, its rename ends and the
  // legend rule then applies to the two Isamarus: the engine is right there.) A second Isamaru joins the renamed one under the same controller instead.
  const renamedAndAnother = (renamed: boolean) => {
    let s = scenario(['Honest Work', 'Isamaru, Hound of Konda', 'Island'], { p1: { hand: ['Honest Work'], battlefield: IS }, p2: { battlefield: ['Isamaru, Hound of Konda'] } });
    if (renamed) s = resolveAll(castAuto(s, 'Honest Work', { answers: [target(find(s, 'Isamaru, Hound of Konda', 'battlefield', 'p2'))] }));
    s = tweak(s, (t) => { put(t, 'p2', 'battlefield', 'Isamaru, Hound of Konda'); });
    return pass(s);
  };

  it('a legendary permanent renamed and one with its old name: different names, both stay', () => {
    const s = renamedAndAnother(true);
    expect(s.pending?.kind).toBe('priority');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Isamaru, Hound of Konda' && s.objects[id]!.controller === 'p2')).toHaveLength(2);
  });

  it('negative: the same two without the rename meet the legend rule', () => {
    const s = renamedAndAnother(false);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending?.prompt).toMatch(/named Isamaru, Hound of Konda/);
  });
});
