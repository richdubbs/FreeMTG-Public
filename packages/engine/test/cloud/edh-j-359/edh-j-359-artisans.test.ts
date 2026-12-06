/**
 * Round edh-j-359 (code edhj359): "isn't the target of an ability from another creature named ~" (ObjectFilter.notTargetedByAbilityOf), played with synthetic cards
 * (invented names, design 6.10). CR cites from memory (unverified): CR 115.1, 115.9, 113.7a, 705.1-705.2, 701.6a.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, activations, answer, card, cast, drive, find, full, lifeOf, obj, passBoth, scenario } from '../r4-cost/support';

const SPELL = 'Counter target artifact spell you control that isn\'t the target of an ability from another creature named Test Tinker Gob.';
const GOB = card('Test Tinker Gob', 'Artifact Creature — Goblin', `{T}: Flip a coin. If you win the flip, draw a card. If you lose the flip, ${SPELL.replace('Counter', 'counter')}`, '{0}', ['1', '1']);
const OTHER = card('Test Other Gob', 'Artifact Creature — Goblin', `{T}: Flip a coin. If you win the flip, draw a card. If you lose the flip, ${SPELL.replace('Counter', 'counter')}`, '{0}', ['1', '1']);
const TRINKET = card('Test Trinket', 'Artifact', '', '{0}');
const DEFS = [GOB, OTHER, TRINKET];
const LIB = Array.from({ length: 6 }, () => 'Test Trinket');

const board = (bf: string[]): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Trinket'], battlefield: bf, library: LIB } });
const inGy = (s: GameState, name: string): boolean => s.zones.graveyard['p1']!.some((id) => s.objects[id]!.defId === name);

/** p1 casts the trinket (it stays on the stack) and activates `which` ability objects, each targeting the trinket spell. Returns the state with the stack as built. */
function activateAll(bf: string[], gobs: number[]): GameState {
  let s = cast(board(bf), 'Test Trinket');
  const spell = s.zones.stack[0]!;
  const onField = bf.map((n) => find(s, n, 'battlefield', 'p1'));
  for (const i of gobs) {
    const a = activations(s, bf[i]!).find((x) => x.object === onField[i]);
    if (!a) return s;
    s = drive(act(s, a.action), { targets: [[obj(spell)]] });
  }
  return s;
}

describe('CR 115.1, 115.9, 113.7a: a target restriction on abilities that already target the object', () => {
  it('is automated', () => expect(full(GOB)).toBe(true));
  it('a second creature of the same name cannot target the spell that the first one targets (it has no other legal target, so it can\'t be activated)', () => {
    let s = cast(board(['Test Tinker Gob', 'Test Tinker Gob']), 'Test Trinket');
    const spell = s.zones.stack[0]!;
    const [g1, g2] = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Tinker Gob');
    expect(activations(s, 'Test Tinker Gob').some((a) => a.object === g1)).toBe(true);
    s = drive(act(s, activations(s, 'Test Tinker Gob').find((a) => a.object === g1)!.action), { targets: [[obj(spell)]] });
    expect(s.zones.stack.length).toBe(2);
    const second = activations(s, 'Test Tinker Gob').find((a) => a.object === g2);
    expect(second === undefined || second.action === undefined).toBe(true);
  });
  it('negative: a creature with another name does not stop it (the restriction names only creatures of that name)', () => {
    let s = cast(board(['Test Tinker Gob', 'Test Other Gob']), 'Test Trinket');
    const spell = s.zones.stack[0]!;
    const g1 = find(s, 'Test Tinker Gob', 'battlefield', 'p1');
    const g2 = find(s, 'Test Other Gob', 'battlefield', 'p1');
    s = drive(act(s, activations(s, 'Test Other Gob').find((a) => a.object === g2)!.action), { targets: [[obj(spell)]] });
    const first = activations(s, 'Test Tinker Gob').find((a) => a.object === g1);
    expect(first).toBeDefined();
  });
  it('one creature alone can target the spell (it is not "another" creature), and losing the flip counters the artifact spell; winning draws a card', () => {
    const s0 = activateAll(['Test Tinker Gob'], [0]);
    expect(s0.zones.stack.length).toBe(2);
    const outcomes = (['heads', 'tails'] as const).map((call) => {
      let s = passBoth(s0);
      if (s.pending?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [call] });
      s = drive(s);
      const countered = inGy(s, 'Test Trinket');
      const drew = s.zones.hand['p1']!.length;
      return countered ? 'lost' : drew === 1 ? 'won' : `?${drew}`;
    });
    expect(new Set(outcomes)).toEqual(new Set(['won', 'lost']));
  });
  it('life is untouched by the restriction scenario (sanity)', () => expect(lifeOf(board(['Test Tinker Gob']))).toBe(20));
});
