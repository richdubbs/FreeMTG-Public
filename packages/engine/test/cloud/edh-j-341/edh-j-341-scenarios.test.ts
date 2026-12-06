/**
 * edh-j-341: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 205.3i, 305.7, 611.2c, 613.1d   "Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn." (Vision Charm)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, answer, find, findAll, legal, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const subs = (s: GameState, id: string): string[] => getChars(s, id).subtypes;

const KALEIDO = card('Test Kaleidoscope', 'Artifact', '{0}: Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn.');
const DESERT = card('Test Desert', 'Land — Desert', '{T}: Add {C}.');
describe('CR 205.3i, 305.7, 611.2c, 613.1d: "Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn." (Vision Charm)', () => {
  it('is automated', () => { expect(full(KALEIDO)).toBe(true); });
  const run = (first: string, second: string, setup: Parameters<typeof scenario>[1]): GameState => {
    const s0 = scenario(['Forest', 'Mountain', 'Island'], { ...setup, defs: [KALEIDO, DESERT, ...(setup?.defs ?? [])] });
    let s = act(s0, legal(s0, 'p1', 'activate').find((l) => l.action.type === 'activate')!.action);
    let chosen = 0;
    for (let i = 0; i < 12 && s.pending !== null && (s.pending.kind === 'priority' ? s.zones.stack.length > 0 : true); i++) {
      if (s.pending.kind === 'priority') { s = pass(s); continue; }
      if (s.pending.kind !== 'chooseName') throw new Error(`unexpected ${s.pending.kind}`);
      s = answer(s, { kind: 'chooseName', name: chosen++ === 0 ? first : second }); // the first prompt is the land type, the second the basic land type
    }
    return s;
  };
  it('every land of the first type (any controller, a nonbasic land type too) becomes the second type; a land of another type does not', () => {
    const s = run('Desert', 'Island', { p1: { battlefield: ['Test Kaleidoscope', 'Test Desert', 'Forest'] }, p2: { battlefield: ['Test Desert', 'Mountain'] } });
    for (const id of findAll(s, 'Test Desert', 'battlefield', 'p1').concat(findAll(s, 'Test Desert', 'battlefield', 'p2'))) expect(subs(s, id)).toEqual(['Island']);
    expect(subs(s, find(s, 'Forest', 'battlefield', 'p1'))).toEqual(['Forest']);
    expect(subs(s, find(s, 'Mountain', 'battlefield', 'p2'))).toEqual(['Mountain']);
  });
  it('negative: when no land has the first type nothing changes (the creature type of a creature is never touched)', () => {
    const s = run('Desert', 'Island', { p1: { battlefield: ['Test Kaleidoscope', 'Forest'] }, p2: { battlefield: ['Mountain'] } });
    expect(subs(s, find(s, 'Forest', 'battlefield', 'p1'))).toEqual(['Forest']);
    expect(subs(s, find(s, 'Mountain', 'battlefield', 'p2'))).toEqual(['Mountain']);
  });
});

// ---- Triumph of Saint Katherine --------------------------------------------------------------------------------------------------------------------------------------
const KATHERINE = card('Test Katherine', 'Creature — Human Warrior', "{0}, Sacrifice this creature: You gain 1 life.\nWhen this creature is put into your graveyard from the battlefield, exile it and the top six cards of your library in a face-down pile. If you do, shuffle that pile and put it back on top of your library.", ['5', '5']);
const FILLER = Array.from({ length: 8 }, (_, i) => card(`Test Filler ${i + 1}`, 'Sorcery', ''));
describe('CR 700.3, 406.3, 401.3, 608.2c: "When this creature is put into your graveyard from the battlefield, exile it and the top six cards of your library in a face-down pile. If you do, shuffle that pile and put it back on top of your library." (Triumph of Saint Katherine)', () => {
  it('is automated', () => { expect(full(KATHERINE)).toBe(true); });
  /** The library from the top down (the first of the array is the top). */
  const top = (s: GameState): string[] => s.zones.library['p1']!.map((id) => s.objects[id]!.defId);
  const run = (topDown: string[]): GameState => {
    const s0 = scenario([], { defs: [KATHERINE, ...FILLER], p1: { battlefield: ['Test Katherine'], library: topDown } });
    let s = act(s0, legal(s0, 'p1', 'activate').find((l) => l.action.type === 'activate')!.action);
    for (let i = 0; i < 20 && s.pending !== null && (s.pending.kind !== 'priority' || s.zones.stack.length > 0); i++) {
      if (s.pending.kind === 'priority') { s = pass(s); continue; }
      if (s.pending.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      throw new Error(`unexpected ${s.pending.kind}`);
    }
    return s;
  };
  const eight = FILLER.map((_, i) => `Test Filler ${i + 1}`);
  it('the creature and the top six cards leave the graveyard and the library top and come back as the top seven cards of the library, shuffled; the cards below stay below in order', () => {
    const s = run(eight);
    const lib = top(s);
    expect(lib.length).toBe(20 + 8 + 1);
    expect(lib.slice(0, 7).sort()).toEqual(['Test Filler 1', 'Test Filler 2', 'Test Filler 3', 'Test Filler 4', 'Test Filler 5', 'Test Filler 6', 'Test Katherine'].sort());
    expect(lib.slice(7, 9)).toEqual(['Test Filler 7', 'Test Filler 8']);
    expect(s.zones.graveyard['p1']!.map((id) => s.objects[id]!.defId)).toEqual([]);
    expect(s.zones.exile.length).toBe(0);
  });
  it('negative: the cards below the top six are not part of the pile (Test Filler 7 and 8 are never among the top seven)', () => {
    const s = run(eight);
    expect(top(s).slice(0, 7)).not.toContain('Test Filler 7');
    expect(top(s).slice(0, 7)).not.toContain('Test Filler 8');
  });
});
