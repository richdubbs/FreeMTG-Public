/**
 * The computer's harmful Auras on the other player's creatures (CR 303.4):
 *  - "can't attack or block" (Pacifism) leaves {T} abilities working (CR 602.5): it goes on a plain attacker, not a pinger or a mana creature;
 *  - one that also stops activated abilities (Arrest) goes on the pinger;
 *  - -N/-N that brings toughness to 0 (Dead Weight, CR 704.5f) kills a small creature rather than shrinking a big one;
 *  - it never puts a harmful Aura on its own creature, nor a bonus Aura on the other player's.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario, type PutOptions } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const C = (name: string, cost: string, type: string, text: string, p?: string, t?: string) =>
  compileCard({ layout: 'normal', colors: [], name, mana_cost: cost, type_line: type, oracle_text: text, ...(p ? { power: p, toughness: t } : {}) } as OracleCard);
const DEFS = [
  C('Test Pacifism', '{1}{W}', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack or block."),
  C('Test Arrest', '{2}{W}', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack or block, and its activated abilities can't be activated."),
  C('Test Dead Weight', '{B}', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets -2/-2.'),
  C('Test Holy Strength', '{W}', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+2.'),
  C('Test Pinger', '{2}{R}', 'Creature — Human Wizard', '{T}: This creature deals 1 damage to any target.', '1', '1'),
  C('Test Big Pinger', '{2}{R}', 'Creature — Human Wizard', '{T}: This creature deals 1 damage to any target.', '2', '2'),
  C('Test Elf', '{G}', 'Creature — Elf', '{T}: Add {G}.', '2', '2'),
  C('Test Bear', '{1}{G}', 'Creature — Bear', '', '2', '2'),
  C('Test Ogre', '{3}{R}', 'Creature — Ogre', '', '4', '4'),
];
const REAL = ['Plains', 'Swamp'];
const texts = (s: GameState): string[] => s.log.map((l) => (l as { text: string }).text);

/** The computer plays its first turn (the other player passes). */
function play(s: GameState): GameState {
  for (let n = 0; n < 400 && !s.result && s.turn.number <= 1; n++) {
    const d = s.pending!;
    const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}
const log = (hand: string, mine: (string | PutOptions)[], theirs: string[]): string[] =>
  texts(play(scenario(REAL, { p1: { hand: [hand], battlefield: mine }, p2: { battlefield: theirs }, defs: DEFS })));
const plains = (n: number) => Array<string>(n).fill('Plains');

describe("can't attack or block", () => {
  it('Pacifism goes on the bear, not the pinger whose ability still works', () => {
    expect(log('Test Pacifism', plains(2), ['Test Big Pinger', 'Test Bear'])).toContain('Test Pacifism is attached to Test Bear.');
  });
  it('Pacifism goes on the bear, not the mana elf that still taps for mana', () => {
    expect(log('Test Pacifism', plains(2), ['Test Elf', 'Test Bear'])).toContain('Test Pacifism is attached to Test Bear.');
  });
  it('Pacifism still goes on the biggest attacker', () => {
    expect(log('Test Pacifism', plains(2), ['Test Bear', 'Test Ogre'])).toContain('Test Pacifism is attached to Test Ogre.');
  });
  it('Arrest, which stops the ability too, goes on the pinger', () => {
    expect(log('Test Arrest', plains(3), ['Test Pinger', 'Test Bear'])).toContain('Test Arrest is attached to Test Pinger.');
  });
});

describe('-N/-N Auras', () => {
  it('Dead Weight kills the bear rather than shrinking the ogre', () => {
    expect(log('Test Dead Weight', ['Swamp'], ['Test Ogre', 'Test Bear'])).toContain('Test Dead Weight is attached to Test Bear.');
  });
  it('Dead Weight still goes on the ogre when nothing dies to it', () => {
    expect(log('Test Dead Weight', ['Swamp'], ['Test Ogre'])).toContain('Test Dead Weight is attached to Test Ogre.');
  });
});

describe('whose creature', () => {
  it('no harmful Aura on its own creature', () => {
    expect(log('Test Pacifism', [...plains(2), 'Test Bear'], []).some((t) => /casts Test Pacifism/.test(t))).toBe(false);
    expect(log('Test Dead Weight', ['Swamp', 'Test Bear'], []).some((t) => /casts Test Dead Weight/.test(t))).toBe(false);
  });
  it('no bonus Aura on the other player\'s creature', () => {
    expect(log('Test Holy Strength', plains(1), ['Test Ogre']).some((t) => /casts Test Holy Strength/.test(t))).toBe(false);
  });
});
