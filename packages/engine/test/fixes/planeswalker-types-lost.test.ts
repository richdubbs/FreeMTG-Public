/** CR 205.3d, 205.3j: an object that stops being a planeswalker loses its planeswalker types; its other subtypes stay with their own types. */
import { describe, expect, it } from 'vitest';
import { charsOfObject, type GameState } from '../../src/index';
import { answer, find, pass, scenario, castAuto } from '../m3/scenario';

const resolve = (s: GameState): GameState => {
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
};
const typeLine = (s: GameState, id: string) => {
  const c = charsOfObject(s, s.objects[id]!);
  return { types: [...c.types], subtypes: [...c.subtypes] };
};

describe('a permanent that loses the Planeswalker type loses its planeswalker types (CR 205.3d)', () => {
  it('Imprisoned in the Moon on Gideon Jura: a land with no subtype', () => {
    let s = scenario(['Imprisoned in the Moon', 'Gideon Jura', 'Island'], { p1: { hand: ['Imprisoned in the Moon'], battlefield: ['Island', 'Island', 'Island'] }, p2: { battlefield: [{ name: 'Gideon Jura', counters: { loyalty: 6 } }] } });
    const gideon = find(s, 'Gideon Jura', 'battlefield');
    s = castAuto(s, 'Imprisoned in the Moon');
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: gideon }] });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolve(s);
    expect(typeLine(s, gideon)).toEqual({ types: ['Land'], subtypes: [] });
  }, 30000);

  it('In Too Deep on Gideon Jura: an artifact Clue, not a Gideon', () => {
    let s = scenario(['In Too Deep', 'Gideon Jura', 'Island'], { p1: { hand: ['In Too Deep'], battlefield: ['Island', 'Island', 'Island', 'Island'] }, p2: { battlefield: [{ name: 'Gideon Jura', counters: { loyalty: 6 } }] } });
    const gideon = find(s, 'Gideon Jura', 'battlefield');
    s = castAuto(s, 'In Too Deep');
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: gideon }] });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolve(s);
    const t = typeLine(s, gideon);
    expect(t.types).not.toContain('Planeswalker');
    expect(t.subtypes).not.toContain('Gideon');
  }, 30000);

  it('a planeswalker that stays one keeps its planeswalker type', () => {
    const s = scenario(['Gideon Jura'], { p2: { battlefield: [{ name: 'Gideon Jura', counters: { loyalty: 6 } }] } });
    expect(typeLine(s, find(s, 'Gideon Jura', 'battlefield')).subtypes).toEqual(['Gideon']);
  }, 30000);
});
