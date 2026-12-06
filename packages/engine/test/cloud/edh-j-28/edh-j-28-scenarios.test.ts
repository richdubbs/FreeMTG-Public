/**
 * Commander worker K=8, round edh-j-28: the round's cards played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, card, cast, full, passBoth, scenario } from '../r3-cost/support';
import { find } from '../../m3/scenario';

const attachedTo = (s: GameState, id: string): string | undefined => (s.objects[id] as unknown as { attachedTo?: string }).attachedTo;

describe('Grifter\'s Blade: "As this Equipment enters, choose a creature you control it could be attached to. If you do, it enters attached to that creature." (CR 614.12a, 303.4f, 303.4h)', () => {
  const BLADE = card('Test Knife', 'Artifact — Equipment', 'As this Equipment enters, choose a creature you control it could be attached to. If you do, it enters attached to that creature.\nEquipped creature gets +1/+1.\nEquip {1}', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
  const defs = [BLADE, BEAR, OGRE];
  const start = (mine: string[], theirs: string[]) => scenario([], { defs, p1: { hand: ['Test Knife'], battlefield: mine }, p2: { battlefield: theirs } } as never);
  it('has no manual part', () => expect(full(BLADE)).toBe(true));
  it('with one creature of yours it enters attached to it; an opponent\'s creature is no choice', () => {
    let s = start(['Test Bear'], ['Test Ogre']);
    s = passBoth(cast(s, 'Test Knife'));
    const blade = find(s, 'Test Knife', 'battlefield', 'p1');
    expect(attachedTo(s, blade)).toBe(find(s, 'Test Bear', 'battlefield', 'p1'));
  });
  it('with two creatures of yours the player chooses which one', () => {
    let s = start(['Test Bear', 'Test Ogre'], []);
    s = passBoth(cast(s, 'Test Knife'));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { player?: string }).player).toBe('p1'); // the player it enters under chooses
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
    s = answer(s, { kind: 'chooseObjects', ids: [ogre] });
    expect(attachedTo(s, find(s, 'Test Knife', 'battlefield', 'p1'))).toBe(ogre);
  });
  it('with no creature of yours (only an opponent\'s) it enters unattached', () => {
    let s = start([], ['Test Ogre']);
    s = passBoth(cast(s, 'Test Knife'));
    expect(attachedTo(s, find(s, 'Test Knife', 'battlefield', 'p1'))).toBeUndefined();
  });
});
