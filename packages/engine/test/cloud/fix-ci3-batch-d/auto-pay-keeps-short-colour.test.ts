/**
 * CR 601.2g-h: the player chooses how to pay; the automatic payment keeps the colours the cards in the hand ask for. When every colour in the hand is short of
 * sources, the generic mana is paid from the colour that is least short (or from colourless mana), not from the only blue sources while blue cards wait in the
 * hand.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

const HAND = ['Lightning Bolt', 'Lightning Bolt', 'Unsummon', 'Essence of the Wild', 'Phantasmal Image', 'Phantasmal Image', 'Spark Double'];
const CARDS = ['Sol Ring', 'Mountain', 'Island', 'Forest', ...HAND];

function castAuto(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand') });
  for (let i = 0; i < 10 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
  return s;
}
const untappedIslands = (s: GameState): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Island' && !s.objects[id]!.tapped).length;

describe('CR 601.2g-h: automatic payment with every colour of the hand short', () => {
  it('Sol Ring ({1}) is not paid with an Island', () => {
    const s0 = scenario(CARDS, { p1: { hand: ['Sol Ring', ...HAND], battlefield: ['Mountain', 'Island', 'Island', 'Forest', 'Forest', 'Sol Ring'] } });
    const s = castAuto(s0, 'Sol Ring');
    expect(s.zones.stack.length).toBe(1);
    expect(untappedIslands(s)).toBe(2);
  });
  it('Spark Double ({3}{U}) is paid with one Island, two Sol Rings and no second Island', () => {
    const s0 = scenario(CARDS, { p1: { hand: [...HAND.filter((n) => n !== 'Essence of the Wild' && n !== 'Lightning Bolt'), 'Lightning Bolt'], battlefield: ['Mountain', 'Island', 'Island', 'Forest', 'Forest', 'Sol Ring', 'Sol Ring'] } });
    const s = castAuto(s0, 'Spark Double');
    expect(s.zones.stack.length).toBe(1);
    expect(untappedIslands(s)).toBe(1);
  });
  it('Spark Double ({3}{U}) with blue, green and red cards in the hand leaves an Island', () => {
    const s0 = scenario(CARDS, { p1: { hand: ['Spark Double', 'Phantasmal Image', 'Unsummon', 'Essence of the Wild', 'Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain', 'Island', 'Island', 'Forest', 'Forest', 'Sol Ring', 'Sol Ring'] } });
    const s = castAuto(s0, 'Spark Double');
    expect(s.zones.stack.length).toBe(1);
    expect(untappedIslands(s)).toBe(1);
  });
});
