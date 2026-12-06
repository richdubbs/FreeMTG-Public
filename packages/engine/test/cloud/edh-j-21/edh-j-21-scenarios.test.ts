/**
 * Commander round edh-j-21: "Simultaneously, all phased-out creatures phase in and all creatures with phasing phase out." (Time and Tide), played through the engine with synthetic cards
 * (invented names, design 6.10). CR 702.26b-c, 608.2c (cites from memory: unverified).
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { clone } from '../../../src/util/clone';
import { act, find, scenario } from '../../m3/scenario';
import { card, full, named, resolveAll } from '../cmd3/helpers';

const TIDE = card('Test Turning Tide', 'Sorcery', 'Simultaneously, all phased-out creatures phase in and all creatures with phasing phase out.');
const SPRITE = card('Test Phasing Sprite', 'Creature — Spirit', 'Phasing', ['1', '1']);
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
const phased = (s: GameState, id: ObjectId): boolean => s.objects[id]!.phasedOut === true;

function game(): { s: GameState; sprite: ObjectId; sprite2: ObjectId; bear: ObjectId; bear2: ObjectId } {
  let s = scenario([], { defs: [TIDE, SPRITE, BEAR], p1: { hand: ['Test Turning Tide'], battlefield: ['Test Phasing Sprite', 'Test Phasing Sprite', 'Test Plain Bear', 'Test Plain Bear'] } });
  s = clone(s);
  const sprites = named(s, 'Test Phasing Sprite');
  const bears = named(s, 'Test Plain Bear');
  s.objects[sprites[1]!]!.phasedOut = true; // a creature with phasing that is already phased out
  s.objects[bears[1]!]!.phasedOut = true; // an ordinary creature that is phased out
  return { s, sprite: sprites[0]!, sprite2: sprites[1]!, bear: bears[0]!, bear2: bears[1]! };
}

describe('CR 702.26b-c, 608.2c: "Simultaneously, all phased-out creatures phase in and all creatures with phasing phase out." (eff.edhj21.phase.swap)', () => {
  it('the card is full', () => { expect(full(TIDE)).toBe(true); });
  it('phased-out creatures phase in, phased-in creatures with phasing phase out, a phased-out creature with phasing only phases in, others do not change', () => {
    const g = game();
    const s = resolveAll(act(g.s, { type: 'cast', player: 'p1', card: find(g.s, 'Test Turning Tide', 'hand', 'p1') } as never));
    expect(phased(s, g.bear2)).toBe(false); // phased in
    expect(phased(s, g.sprite2)).toBe(false); // phased in, and not phased out again
    expect(phased(s, g.sprite)).toBe(true); // had phasing, was phased in: phased out
    expect(phased(s, g.bear)).toBe(false); // no phasing, already in: unchanged
  });
  it('negative: with nothing phased out, ordinary creatures stay in and only creatures with phasing phase out', () => {
    const g = game();
    const s0 = clone(g.s);
    s0.objects[g.sprite2]!.phasedOut = false;
    s0.objects[g.bear2]!.phasedOut = false;
    s0.objects[g.sprite]!.phasedOut = false;
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Turning Tide', 'hand', 'p1') } as never));
    expect(phased(s, g.bear)).toBe(false);
    expect(phased(s, g.bear2)).toBe(false);
    expect(phased(s, g.sprite)).toBe(true); // creatures with phasing do phase out
    expect(phased(s, g.sprite2)).toBe(true);
  });
});
