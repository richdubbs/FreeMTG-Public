/**
 * A-1: The Immortal Sun stops "planeswalkers' loyalty abilities": the loyalty abilities of a permanent that is not a planeswalker (Jace Beleren equipped with
 * Luxior, Giada's Gift) can still be activated (card text; CR 606.3, 205.2a, cited from memory). "Players can't activate loyalty abilities" names no type.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../src/index';
import { getChars } from '../../src/rules/characteristics';
import { find, put, scenario } from '../m3/scenario';

const oc = (name: string, type_line: string, oracle_text: string) => compileCard({ name, layout: 'normal', mana_cost: '{6}', type_line, oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const SUN = oc('The Immortal Sun', 'Legendary Artifact', "Players can't activate planeswalkers' loyalty abilities.\nAt the beginning of your draw step, draw an additional card.\nSpells you cast cost {1} less to cast.\nCreatures you control get +1/+1.");
const LUXIOR = oc("Luxior, Giada's Gift", 'Legendary Artifact — Equipment', "Equipped creature gets +1/+1 for each counter on it.\nEquipped permanent isn't a planeswalker and is a creature in addition to its other types. (Loyalty abilities can still be activated.)\nEquip planeswalker {1}\nEquip {3}");
const BAN_ALL = oc('Test Loyalty Ban', 'Artifact', "Players can't activate loyalty abilities.");

function board(ban: string, equipped: boolean): { s: GameState; jace: string } {
  const s = scenario(['Jace Beleren'], { defs: [SUN, LUXIOR, BAN_ALL], p1: { battlefield: [ban, { name: 'Jace Beleren', counters: { loyalty: 3 } } as never] } });
  const jace = find(s, 'Jace Beleren', 'battlefield', 'p1');
  if (equipped) s.objects[put(s, 'p1', 'battlefield', "Luxior, Giada's Gift")]!.attachedTo = jace; // test setup: Luxior attached to Jace (CR 301.5)
  return { s, jace };
}
const loyalty = (s: GameState, jace: string): boolean => legalActions(s, 'p1').some((a) => a.object === jace && /\+2/.test(a.label));

describe("A-1: The Immortal Sun stops only planeswalkers' loyalty abilities", () => {
  it('Jace equipped with Luxior is a creature, not a planeswalker, and its +2 is offered', () => {
    const { s, jace } = board('The Immortal Sun', true);
    expect(getChars(s, jace).types).not.toContain('Planeswalker');
    expect(loyalty(s, jace)).toBe(true);
  });
  it('an unequipped Jace still cannot activate', () => {
    const { s, jace } = board('The Immortal Sun', false);
    expect(loyalty(s, jace)).toBe(false);
  });
  it('"Players can\'t activate loyalty abilities" stops the equipped Jace too', () => {
    const { s, jace } = board('Test Loyalty Ban', true);
    expect(loyalty(s, jace)).toBe(false);
  });
});
