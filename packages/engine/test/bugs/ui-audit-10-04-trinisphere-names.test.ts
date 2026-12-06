/**
 * CR 601.2f, 118.7: the payment and the log name only the cost changes that change the total cost. Trinisphere ("each spell that would cost less than three
 * mana to cast costs three mana") changes nothing on a spell that already costs three or more, and a second Trinisphere adds nothing to the first.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { castCostSources, viewFor } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);
const changeLines = (s: GameState): string[] => viewFor(s, 'p2').log.map((e) => e.text).filter((t) => /total cost of/.test(t));
const payment = (s: GameState): string[] => ((s.pending as { costChanges?: { source: string }[] }).costChanges ?? []).map((c) => c.source);

describe('Trinisphere is named only when it changes the cost', () => {
  it('Hill Giant ({3}{R}) under Trinisphere: no cost change is named', () => {
    const s = scenario(['Trinisphere', 'Hill Giant', 'Mountain'], { p1: { hand: ['Hill Giant'], battlefield: L(4, 'Mountain') }, p2: { battlefield: ['Trinisphere'] } });
    expect(castCostSources(s, 'p1', find(s, 'Hill Giant', 'hand'))).toEqual([]);
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Hill Giant', 'hand') });
    expect(t.pending).toMatchObject({ kind: 'payCost' });
    expect(payment(t)).toEqual([]);
    expect(changeLines(answer(t, { kind: 'payCost', auto: true }))).toEqual([]);
  }, 30000);

  it('Shock under Thalia and Trinisphere ({1}{R} becomes {2}{R}): both are named', () => {
    const s = scenario(['Trinisphere', 'Thalia, Guardian of Thraben', 'Shock', 'Mountain'], { p1: { hand: ['Shock'], battlefield: L(4, 'Mountain') }, p2: { battlefield: ['Trinisphere', 'Thalia, Guardian of Thraben'] } });

    expect(castCostSources(s, 'p1', find(s, 'Shock', 'hand'))).toEqual(['Trinisphere', 'Thalia, Guardian of Thraben']);
  }, 30000);

  it('Fire ({1}{R}) under Thalia and Trinisphere costs {2}{R} from Thalia alone: Trinisphere is not named', () => {
    const s = scenario(['Trinisphere', 'Thalia, Guardian of Thraben', 'Fire // Ice', 'Mountain'], { p1: { hand: ['Fire // Ice'], battlefield: L(4, 'Mountain') }, p2: { battlefield: ['Trinisphere', 'Thalia, Guardian of Thraben'] } });
    expect(castCostSources(s, 'p1', find(s, 'Fire // Ice', 'hand'))).toEqual(['Thalia, Guardian of Thraben']);
  }, 30000);

  it('Lightning Bolt under two Trinispheres: Trinisphere is named once', () => {
    const s = scenario(['Trinisphere', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: L(4, 'Mountain') }, p2: { battlefield: ['Trinisphere', 'Trinisphere'] } });
    expect(castCostSources(s, 'p1', find(s, 'Lightning Bolt', 'hand'))).toEqual(['Trinisphere']);
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
      if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(t.pending).toMatchObject({ kind: 'payCost' });
    expect(payment(t)).toEqual(['Trinisphere']);
    t = answer(t, { kind: 'payCost', auto: true });
    expect(changeLines(t)).toEqual(['The total cost of Lightning Bolt is changed by Trinisphere ("As long as Trinisphere is untapped, each spell that would cost less than three mana to cast costs three mana to cast.").']);
  }, 30000);
});
