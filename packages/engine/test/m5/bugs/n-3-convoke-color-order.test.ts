/** N-3 (CR 702.51a, 601.2h): a convoke cost is payable by any combination of creatures, not only by the first ones listed. */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../../src/index';
import { compileCard, type OracleCard } from '../../../src/index';
import { act, answer, find, findAll, passBoth, scenario } from '../../m3/scenario';

const castable = (battlefield: string[]): boolean =>
  legalActions(scenario(['Bennie Bracks, Zoologist', 'Grizzly Bears', 'White Knight', 'Llanowar Elves'], { p1: { hand: ['Bennie Bracks, Zoologist'], battlefield } }), 'p1').some((a) => a.kind === 'cast');

describe('N-3: convoke with the creature of the needed color listed last', () => {
  it('four Bears then a White Knight pay {3}{W}', () => {
    expect(castable(['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'White Knight'])).toBe(true);
  });
  it('the Knight listed first still works', () => {
    expect(castable(['White Knight', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'])).toBe(true);
  });
  it('green creatures alone cannot pay the {W}', () => {
    expect(castable(['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'])).toBe(false);
  });
  it('the cast goes through with the Knight and three Bears tapped', () => {
    let s = scenario(['Bennie Bracks, Zoologist', 'Grizzly Bears', 'White Knight'], { p1: { hand: ['Bennie Bracks, Zoologist'], battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'White Knight'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Bennie Bracks, Zoologist', 'hand') });
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'White Knight', 'battlefield'), ...findAll(s, 'Grizzly Bears', 'battlefield').slice(0, 3)] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = passBoth(s);
    expect(find(s, 'Bennie Bracks, Zoologist', 'battlefield')).toBeDefined();
  });
  it('a hybrid symbol before a single-color one: the white creature is kept for {W}', () => {
    const card = (name: string, cost: string, type: string, text: string, colors: string[], pt?: [string, string]) => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
    const defs = [card('Test Hybrid Convoker', '{2}{W/U}{W}', 'Creature — Test', 'Convoke', ['W', 'U'], ['3', '3']), card('Test White One', '{W}', 'Creature — Test', '', ['W'], ['1', '1']), card('Test Blue One', '{U}', 'Creature — Test', '', ['U'], ['1', '1'])];
    const s = scenario(['Grizzly Bears'], { defs, p1: { hand: ['Test Hybrid Convoker'], battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Test White One', 'Test Blue One'] } });
    expect(legalActions(s, 'p1').some((a) => a.kind === 'cast')).toBe(true);
  });
});
