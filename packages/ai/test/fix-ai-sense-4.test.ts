/**
 * The computer's choices for another player's spell and among its own permanents:
 *  - separating its own lands into two piles for an opponent to choose (CR 700.3a, 608.2d);
 *  - which of its own cards an opponent's spell takes for that player (CR 608.2d);
 *  - the mode of an opponent's "an opponent chooses one" spell (CR 700.2).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { battlefieldNames, castAuto, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

/** Resolves the stack with every decision made by the computer's code (priority passes for both players). */
function resolve(s: GameState): GameState {
  for (let n = 0; n < 40 && s.zones.stack.length > 0; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    s = applyAction(s, d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'k')).state;
  }
  return s;
}


const graveyard = (s: GameState, p: string): string[] => (s.zones.graveyard[p] ?? []).map((id) => s.objects[id]!.defId);

describe('piles of its own permanents', () => {
  it('Bend or Break: the computer splits its six Forests, it does not put all of them in one pile', () => {
    let s = scenario(['Mountain', 'Forest', 'Bend or Break'], { p1: { hand: ['Bend or Break'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: Array(6).fill('Forest') } });
    s = castAuto(s, 'Bend or Break');
    s = resolve(s);
    expect(battlefieldNames(s, 'p2').length).toBeGreaterThanOrEqual(3);
  });
  it('Bend or Break cast by the computer: it splits its own ten lands too', () => {
    let s = scenario(['Mountain', 'Forest', 'Bend or Break'], { p1: { hand: ['Bend or Break'], battlefield: [...Array(6).fill('Mountain'), ...Array(4).fill('Forest')] }, p2: { battlefield: ['Forest', 'Forest'] } });
    s = castAuto(s, 'Bend or Break');
    s = resolve(s);
    expect(battlefieldNames(s, 'p1').length).toBeGreaterThanOrEqual(5);
  });
});

describe("an opponent's spell: which of its own the computer gives up", () => {
  it('Scrounge: the computer hands over Ornithopter, not Argentum Masticore', () => {
    let s = scenario(['Swamp', 'Forest', 'Scrounge', 'Ornithopter', 'Argentum Masticore'], { p1: { hand: ['Scrounge'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Forest'], graveyard: ['Ornithopter', 'Argentum Masticore'] } });
    s = castAuto(s, 'Scrounge');
    s = resolve(s);
    expect(battlefieldNames(s, 'p1').filter((n) => n === 'Ornithopter' || n === 'Argentum Masticore')).toEqual(['Ornithopter']);
    expect(graveyard(s, 'p2')).toEqual(['Argentum Masticore']);
  });
  it("Sakashima's Will: the computer gives up Llanowar Elves, not Serra Angel", () => {
    let s = scenario(['Island', 'Forest', "Sakashima's Will", 'Serra Angel', 'Llanowar Elves'], { p1: { hand: ["Sakashima's Will"], battlefield: ['Island', 'Island', 'Island', 'Island'] }, p2: { battlefield: ['Serra Angel', 'Llanowar Elves', 'Forest'] } });
    s = castAuto(s, "Sakashima's Will");
    s = resolve(s);
    expect(battlefieldNames(s, 'p1')).toContain('Llanowar Elves');
    expect(battlefieldNames(s, 'p2')).toContain('Serra Angel');
  });
});

describe('"an opponent chooses one"', () => {
  it('Misfortune: the computer picks the mode that helps the caster, not the one that hurts itself', () => {
    let s = scenario(['Swamp', 'Mountain', 'Forest', 'Misfortune', 'Grizzly Bears', 'Serra Angel', 'Llanowar Elves'], { p1: { hand: ['Misfortune'], battlefield: ['Swamp', 'Mountain', 'Forest', 'Forest', 'Grizzly Bears'] }, p2: { battlefield: ['Serra Angel', 'Llanowar Elves', 'Forest'] } });
    s = castAuto(s, 'Misfortune');
    s = resolve(s);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(20);
    expect(battlefieldNames(s, 'p2')).toContain('Llanowar Elves');
  });
});
