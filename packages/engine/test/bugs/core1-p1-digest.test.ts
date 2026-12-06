import { describe, expect, it } from 'vitest';
import { gameDigest, type GameState } from '../../src/index';
import { find, scenario } from '../m3/scenario';

const variant = (base: GameState, f: (s: GameState) => void): GameState => {
  const s = JSON.parse(JSON.stringify(base)) as GameState;
  f(s);
  return s;
};

describe('the replay checkpoint digest covers the facts of the game it used to miss', () => {
  const base = scenario(['Pithing Needle', 'Doomed Traveler', 'Plains'], { p1: { battlefield: ['Pithing Needle', 'Doomed Traveler', 'Plains'] } });
  const needle = find(base, 'Pithing Needle', 'battlefield');
  const traveler = find(base, 'Doomed Traveler', 'battlefield');
  const cases: [string, (s: GameState) => void][] = [
    ['monarch', (s) => { s.designations.monarch = 'p2'; }],
    ['initiative', (s) => { s.designations.initiative = 'p1'; }],
    ['day/night', (s) => { s.designations.dayNight = 'night'; }],
    ["city's blessing", (s) => { s.designations.citysBlessing = ['p1']; }],
    ['the Ring', (s) => { s.designations.ring = { p1: { tempted: 1, bearer: traveler } } as never; }],
    ['lands played', (s) => { s.players[0]!.landsPlayedThisTurn = 1; }],
    ['mulligans', (s) => { s.players[1]!.mulligans = 1; }],
    ['chosen name', (s) => { s.objects[needle]!.chosen = { name: 'Llanowar Elves' }; }],
    ['controlled since', (s) => { s.objects[traveler]!.controlledSinceTurn = 7; }],
    ['activations this turn', (s) => { s.turnActivations[`${needle}|0`] = 1; }],
    ['pending decision', (s) => { s.pending = { ...s.pending!, player: 'p2' }; }],
  ];
  for (const [what, f] of cases) it(what, () => expect(gameDigest(variant(base, f))).not.toBe(gameDigest(base)));
  it('is still the same for the same state, and starts with the version', () => {
    expect(gameDigest(variant(base, () => {}))).toBe(gameDigest(base));
    expect(gameDigest(base)).toMatch(/^d3:[0-9a-f]{32}$/);
  });
});
