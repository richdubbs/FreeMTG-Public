/**
 * Log lines read in whole computer games: a cost change that changes nothing is not logged
 * and names the card instead of "~" (CR 601.2f), damage with one recipient is not "divided" (CR 601.2d, 608.2b), a trigger with no legal target says why
 * without "can't be put on the stack" (CR 603.3d), mana that matches the cost is not listed twice (CR 601.2h), a counter line has a subject (CR 122.1),
 * and the "no creature can attack" line names the Aura that stops each creature (CR 508.1c).
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { act, advanceTo, answer, castAuto, find, pass, passBoth, scenario } from '../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../m4/helpers';

const texts = (s: GameState): string[] => s.log.map((e) => e.text);
const tgt = (...ids: string[]): DecisionAnswer => ({ kind: 'chooseTargets', targets: ids.map((id) => (id === 'p1' || id === 'p2' ? { kind: 'player', id } : { kind: 'object', id })) } as DecisionAnswer);

/** Cast Fireball with X = 2 at the given targets and resolve it. */
function fireball(targets: (s: GameState) => string[], mountains: number): GameState {
  let s = scenario(['Fireball', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Fireball'], battlefield: Array<string>(mountains).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
  const ids = targets(s);
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
  s = answer(s, { kind: 'chooseNumber', n: 2 } as DecisionAnswer);
  s = answer(s, tgt(...ids));
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return passBoth(s);
}

describe('log wording from whole games', () => {
  it('CR 601.2f, 608.2b: Fireball at one target: no cost-change line and no "divided" line', () => {
    const s = fireball((x) => [find(x, 'Grizzly Bears', 'battlefield', 'p2')], 3);
    expect(texts(s).some((t) => /total cost of Fireball/.test(t))).toBe(false);
    expect(texts(s).some((t) => /divided/.test(t))).toBe(false);
    expect(texts(s)).toContain('Fireball deals 2 damage to Grizzly Bears.');
  });

  it('CR 601.2f, 601.2d: Fireball at two targets: the cost line names the card itself, never "~"; the division is shown', () => {
    const s = fireball((x) => [find(x, 'Grizzly Bears', 'battlefield', 'p2'), 'p2'], 4);
    expect(texts(s)).toContain('The total cost of Fireball is changed by its own ability ("Fireball costs {1} more to cast for each target beyond the first.").');
    expect(texts(s).some((t) => t.includes('~'))).toBe(false);
    expect(texts(s).some((t) => /^Fireball's 2 damage is divided evenly, rounded down, among the legal targets: 1 to Grizzly Bears, 1 to Bob\.$/.test(t))).toBe(true);
  });

  it('CR 603.3d: Gravedigger with an empty graveyard: removed from the stack, without "can\'t be put on the stack"', () => {
    let s = scenario(['Gravedigger', 'Swamp'], { p1: { hand: ['Gravedigger'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] } });
    s = passBoth(castAuto(s, 'Gravedigger'));
    expect(texts(s)).toContain('Gravedigger\'s triggered ability is removed from the stack: there is no legal target for "target creature card from your graveyard".');
  });

  it('CR 601.2h: mana that is the cost itself is not listed twice; other mana still is', () => {
    let s = scenario(['Llanowar Elves', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Llanowar Elves', 'Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Forest'] } });
    s = passBoth(castAuto(s, 'Llanowar Elves'));
    s = castAuto(s, 'Grizzly Bears');
    expect(texts(s)).toContain('Alice pays {G} by tapping Forest.');
    expect(texts(s)).toContain('Alice pays {1}{G} by tapping Forest and Forest.');
  });

  it('CR 122.1: a counter line has a subject ("A +1/+1 counter is put on ...")', () => {
    let s = scenario(["Ajani's Pridemate", 'Soul Warden', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ["Ajani's Pridemate", 'Soul Warden', 'Forest', 'Forest'] } });
    s = castAuto(s, 'Grizzly Bears');
    for (let i = 0; i < 6 && (s.zones.stack.length > 0 || i === 0); i++) s = passBoth(s);
    expect(texts(s)).toContain("A +1/+1 counter is put on Ajani's Pridemate.");
  });

  it('CR 508.1c: Pacifism on the only creature: the line says which Aura stops it', () => {
    let s = scenario(['Pacifism', 'Grizzly Bears', 'Plains'], { p1: { hand: ['Pacifism'], battlefield: ['Grizzly Bears', 'Plains', 'Plains'] } });
    s = passBoth(castAuto(s, 'Pacifism', { answers: [tgt(find(s, 'Grizzly Bears', 'battlefield', 'p1'))] }));
    s = advanceTo(s, s.turn.number, 'main2');
    expect(texts(s)).toContain('None of Alice\'s creatures can attack this combat. Grizzly Bears is stopped by Pacifism ("Enchanted creature can\'t attack or block.").');
  });
});
