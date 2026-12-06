/**
 * The computer's "lock-down" effects that leave the creature on the battlefield (CR 303.4, 613.4b):
 *  - "loses all abilities and is a 3/3 Elk" (Kenrith's Transformation) and "is a 0/1 artifact with indestructible" (Darksteel Mutation) are harm, so they
 *    go on the other player's big creature, never on the bot's own;
 *  - "unless they're mana abilities" (Bound in Gold, CR 605.1a) leaves a mana creature's mana: it goes on the bigger attacker;
 *  - "can't block this turn" is not wasted on a tapped creature that can't block anyway (CR 509.1a).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario, type PutOptions } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const C = (name: string, cost: string, type: string, text: string, p?: string, t?: string) =>
  compileCard({ layout: 'normal', colors: [], name, mana_cost: cost, type_line: type, oracle_text: text, ...(p ? { power: p, toughness: t } : {}) } as OracleCard);
const DEFS = [
  C('Test Transformation', '{1}{G}', 'Enchantment — Aura', 'Enchant creature\nWhen this Aura enters, draw a card.\nEnchanted creature loses all abilities and is a green Elk creature with base power and toughness 3/3.'),
  C('Test Mutation', '{1}{W}', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature is an Insect artifact creature with base power and toughness 0/1 and has indestructible, and it loses all other abilities, card types, and creature types.'),
  C('Test Bound', '{W}', 'Enchantment — Aura', "Enchant permanent\nEnchanted permanent can't attack, block, or crew Vehicles, and its activated abilities can't be activated unless they're mana abilities."),
  C('Test Unblock', '{R}', 'Sorcery', "Target creature can't block this turn."),
  C('Test Angel', '{3}{W}{W}', 'Creature — Angel', 'Flying, vigilance', '4', '4'),
  C('Test Elf', '{G}', 'Creature — Elf', '{T}: Add {G}.', '2', '2'),
  C('Test Bear', '{1}{G}', 'Creature — Bear', '', '2', '2'),
  C('Test Big Bear', '{2}{G}', 'Creature — Bear', '', '3', '3'),
  C('Test Ogre', '{3}{R}', 'Creature — Ogre', '', '5', '5'),
  C('Test Squire', '{1}', 'Creature — Human', '', '1', '1'),
];
const REAL = ['Plains', 'Forest', 'Mountain'];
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
const log = (hand: string, mine: (string | PutOptions)[], theirs: (string | PutOptions)[]): string[] =>
  texts(play(scenario(REAL, { p1: { hand: [hand], battlefield: mine }, p2: { battlefield: theirs }, defs: DEFS })));

describe('"loses all abilities and becomes" Auras', () => {
  it("Kenrith's Transformation goes on the other player's big creature, not the bot's own flier", () => {
    const l = log('Test Transformation', ['Forest', 'Forest', 'Test Angel'], ['Test Ogre']);
    expect(l).toContain('Test Transformation is attached to Test Ogre.');
    expect(l).not.toContain('Test Transformation is attached to Test Angel.');
  });
  it("Darksteel Mutation goes on the other player's creature, not the bot's own", () => {
    const l = log('Test Mutation', ['Plains', 'Plains', 'Test Squire'], ['Test Bear', 'Test Ogre']);
    expect(l).toContain('Test Mutation is attached to Test Ogre.');
  });
  it('is not cast to make a small creature bigger', () => {
    expect(log('Test Transformation', ['Forest', 'Forest'], ['Test Bear']).some((t) => t.includes('casts Test Transformation'))).toBe(false);
  });
});

describe('Bound in Gold', () => {
  it('goes on the bigger attacker, not the mana creature whose mana still works', () => {
    expect(log('Test Bound', ['Plains'], ['Test Elf', 'Test Big Bear'])).toContain('Test Bound is attached to Test Big Bear.');
  });
});

describe("can't block", () => {
  it('goes on the untapped blocker, not the tapped creature', () => {
    const l = log('Test Unblock', ['Mountain', 'Test Big Bear'], [{ name: 'Test Ogre', tapped: true }, 'Test Bear']);
    expect(l).toContain('Alice casts Test Unblock targeting Test Bear.');
  });
});
