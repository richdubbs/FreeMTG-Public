/**
 * The payment decision names the sources the automatic payment would use (`PayCostDecision.autoTaps`, CR 601.2g-h), and they are the ones it then taps;
 * auto pay keeps a color a card in hand needs, leaves a creature, a Treasure and a pain land alone while basic lands can pay.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { synthetic } from '../m6/face-down/support';
import { act, answer, find, scenario } from '../m3/scenario';

const p1Names = (s: GameState, keep: (tapped: boolean) => boolean): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && keep(s.objects[id]!.tapped)).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
const cast = (s0: GameState, name: string): GameState => act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
const taps = (s: GameState): string[] | undefined => (s.pending as { autoTaps?: string[] }).autoTaps;
const TWO = synthetic('Test Two', 'Artifact', '{2}', '');
const U = synthetic('Test U Spell', 'Instant', '{U}', 'Draw a card.');
const G1 = synthetic('Test G Spell', 'Sorcery', '{1}{G}', 'You gain 1 life.');
const TREASURE = synthetic('Test Treasure', 'Artifact — Treasure', '', '{T}, Sacrifice this artifact: Add one mana of any color.');

describe('Auto pay names its sources before paying, and keeps what the player still needs (CR 601.2g-h)', () => {
  it('{2} with Island, Forest, Forest and a blue card in hand: the preview names the two Forests, they are tapped, the Island is kept', () => {
    const s0 = scenario(['Island', 'Forest'], { defs: [TWO, U], p1: { hand: ['Test Two', 'Test U Spell'], battlefield: ['Island', 'Forest', 'Forest'] } });
    const s = cast(s0, 'Test Two');
    expect(taps(s)).toEqual(['Forest', 'Forest']);
    const after = answer(s, { kind: 'payCost', auto: true });
    expect(p1Names(after, (t) => t)).toEqual(['Forest', 'Forest']);
    expect(p1Names(after, (t) => !t)).toEqual(['Island']);
  });
  it('{1}{G} with Llanowar Elves and two Forests: the lands pay, the Elves stay untapped', () => {
    const s0 = scenario(['Llanowar Elves', 'Forest'], { defs: [G1], p1: { hand: ['Test G Spell'], battlefield: ['Llanowar Elves', 'Forest', 'Forest'] } });
    const s = cast(s0, 'Test G Spell');
    expect(taps(s)).toEqual(['Forest', 'Forest']);
    expect(p1Names(answer(s, { kind: 'payCost', auto: true }), (t) => !t)).toEqual(['Llanowar Elves']);
  });
  it('{1}{G} with a Treasure and two Forests: the Treasure is kept', () => {
    const s0 = scenario(['Forest'], { defs: [G1, TREASURE], p1: { hand: ['Test G Spell'], battlefield: ['Test Treasure', 'Forest', 'Forest'] } });
    const s = cast(s0, 'Test G Spell');
    expect(taps(s)).toEqual(['Forest', 'Forest']);
    expect(p1Names(answer(s, { kind: 'payCost', auto: true }), (t) => !t)).toEqual(['Test Treasure']);
  });
  it('{1}{G} with Karplusan Forest, Forest and Mountain: no pain, the Karplusan Forest is kept', () => {
    const s0 = scenario(['Karplusan Forest', 'Forest', 'Mountain'], { defs: [G1], p1: { hand: ['Test G Spell'], battlefield: ['Karplusan Forest', 'Forest', 'Mountain'] } });
    const s = cast(s0, 'Test G Spell');
    expect([...(taps(s) ?? [])].sort()).toEqual(['Forest', 'Mountain']);
    expect(p1Names(answer(s, { kind: 'payCost', auto: true }), (t) => !t)).toEqual(['Karplusan Forest']);
  });
});
