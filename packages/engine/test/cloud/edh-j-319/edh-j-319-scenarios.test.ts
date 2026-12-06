/**
 * edh-j-319: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). CR cites are from memory
 * unverified.
 *
 *   CR 701.52a   "Create a 1/1 green Squirrel creature token that's tapped and attacking for each Attraction you've visited this turn." (Squirrel Squatters): with no Attraction deck none is visited, so no token
 *   CR 701.51a   "Open two Attractions." (Step Right Up): with no Attraction deck every Attraction asked for is one log line and nothing else happens; the count is read
 */
import { describe, expect, it } from 'vitest';
import { find, scenario } from '../../m5/helpers';
import { resolveAll } from "../../m5/cr-examples/helpers";
import { castWith, synthetic } from '../../m6/costs/support';
import { attackWith, full, tokens } from '../cmd3/helpers';

const lines = (s: ReturnType<typeof resolveAll>): number => s.log.filter((l) => /has no Attraction deck/.test(l.text) && l.rules?.includes('CR 701.51a')).length;

describe('CR 701.51a: "open two Attractions" with no Attraction deck', () => {
  const TWO = synthetic('Test Two', 'Creature — Sloth Employee', '{1}', 'When this creature enters, open two Attractions.\nWhen this creature enters, you gain 1 life.', { power: '1', toughness: '1' });
  const THREE = synthetic('Test Three', 'Creature — Sloth Employee', '{1}', 'When this creature enters, open three Attractions.', { power: '1', toughness: '1' });
  const ONE = synthetic('Test One', 'Creature — Sloth Employee', '{1}', 'When this creature enters, open an Attraction.', { power: '1', toughness: '1' });
  it('is full', () => { expect(full(TWO)).toBe(true); expect(full(THREE)).toBe(true); });
  const play = (def: typeof TWO, name: string) => resolveAll(castWith(scenario([], { p1: { hand: [name], battlefield: ['Plains'] }, defs: [def] }), name));
  it('two Attractions are two lines; the other enters ability still happens', () => {
    const s0 = scenario([], { p1: { hand: ['Test Two'], battlefield: ['Plains'] }, defs: [TWO] });
    const s = play(TWO, 'Test Two');
    expect(lines(s)).toBe(2);
    expect(s.players[0]!.life).toBe(s0.players[0]!.life + 1);
  });
  it('three Attractions are three lines, one is one (negative: not always two)', () => {
    expect(lines(play(THREE, 'Test Three'))).toBe(3);
    expect(lines(play(ONE, 'Test One'))).toBe(1);
  });
});

describe('CR 701.52a: "a token for each Attraction you\'ve visited this turn"', () => {
  const SQUAT = synthetic('Test Squat', 'Creature — Squirrel', '{1}', 'Whenever this creature attacks, create a 1/1 green Squirrel creature token that\'s tapped and attacking for each Attraction you\'ve visited this turn.', { power: '2', toughness: '2' });
  const PLAIN = synthetic('Test Plain', 'Creature — Squirrel', '{1}', 'Whenever this creature attacks, create a 1/1 green Squirrel creature token that\'s tapped and attacking.', { power: '2', toughness: '2' });
  it('is full', () => expect(full(SQUAT)).toBe(true));
  const attack = (def: typeof SQUAT, name: string) => {
    const s0 = scenario([], { p1: { battlefield: [name] }, p2: {}, defs: [def] });
    return attackWith(s0, [find(s0, name, 'battlefield', 'p1')]);
  };
  it('attacking makes no token, there being no Attraction to have visited (negative: the same trigger without the count makes one)', () => {
    expect(tokens(resolveAll(attack(SQUAT, 'Test Squat'))).length).toBe(0);
    expect(tokens(resolveAll(attack(PLAIN, 'Test Plain'))).length).toBe(1);
  });
});
