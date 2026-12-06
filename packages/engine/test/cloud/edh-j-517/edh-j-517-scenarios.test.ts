/**
 * Round edh-j-517 (Commander replacement worker; code edhj517): the round's readings played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler. Each test is named after the rule it checks, with its negative cases. CR cites from memory, unverified.
 *
 *   CR 105.1, 202.2, 607.2d, 603.8, 614.12   Call to Arms ("As ~ enters, choose a color and an opponent." / "White creatures get +1/+1 as long as the chosen color is the
 *                                            most common color among nontoken permanents the chosen player controls but isn't tied for most common." / the state trigger)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { card, cast, find, full, obj, resolveAll, scenario } from '../r3-cost/support';

const ARMS = card('Test Banner Edict', 'Enchantment', 'As this enchantment enters, choose a color and an opponent.\nWhite creatures get +1/+1 as long as the chosen color is the most common color among nontoken permanents the chosen player controls but isn\'t tied for most common.\nWhen the chosen color isn\'t the most common color among nontoken permanents the chosen player controls or is tied for most common, sacrifice this enchantment.');
const RED = card('Test Red Ox', 'Creature — Ox', '', '{0}', ['1', '1'], ['R']);
const BLUE = card('Test Blue Ox', 'Creature — Ox', '', '{0}', ['1', '1'], ['U']);
const RB = card('Test Red Blue Ox', 'Creature — Ox', '', '{0}', ['1', '1'], ['R', 'U']);
const WHITE = card('Test White Ox', 'Creature — Ox', '', '{0}', ['2', '2'], ['W']);
const GREY = card('Test Grey Ox', 'Artifact Creature — Ox', '', '{0}', ['1', '1']);
const DOOM = card('Test Doom Word', 'Instant', 'Destroy target creature.');
const defs = [DOOM, ARMS, RED, BLUE, RB, WHITE, GREY];

/** p1 casts the enchantment choosing red and the only opponent, p2 holds `theirs`, p1 holds `mine` besides a white creature. */
function game(theirs: string[], mine: string[] = [], color = 'R'): GameState {
  const s = scenario(['Plains'], { defs, p1: { hand: ['Test Banner Edict', 'Test Doom Word'], battlefield: ['Test White Ox', ...mine] }, p2: { battlefield: theirs } });
  return resolveAll(cast(s, 'Test Banner Edict'), { colors: [color] }); // the color is chosen as the spell resolves
}
const power = (s: GameState, name: string): number => Number(getChars(s, find(s, name, 'battlefield', 'p1'))!.power);
const onBattlefield = (s: GameState): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Banner Edict');

describe('CR 105.1, 202.2, 607.2d: Call to Arms', () => {
  it('is full', () => expect(full(ARMS), JSON.stringify(ARMS.automation)).toBe(true));

  it('the chosen color strictly the most common among the chosen player\'s nontoken permanents: white creatures get +1/+1', () => {
    const s = game(['Test Red Ox', 'Test Red Ox', 'Test Blue Ox']);
    expect(onBattlefield(s)).toBe(true);
    expect(power(s, 'Test White Ox')).toBe(3);
  });

  it('the choice is the player\'s: choosing blue makes blue the color that must lead (and red leading then sacrifices it)', () => {
    const blue = game(['Test Blue Ox', 'Test Blue Ox', 'Test Red Ox'], [], 'U');
    expect(onBattlefield(blue)).toBe(true);
    expect(power(blue, 'Test White Ox')).toBe(3);
    expect(onBattlefield(game(['Test Red Ox', 'Test Red Ox', 'Test Blue Ox'], [], 'U'))).toBe(false);
  });

  it('negative: a tie for most common gives no bonus, and the enchantment is sacrificed (CR 603.8)', () => {
    const s = game(['Test Red Ox', 'Test Blue Ox']);
    expect(onBattlefield(s)).toBe(false);
    expect(power(s, 'Test White Ox')).toBe(2);
  });

  it('a multicolored permanent counts for each of its colors: red and blue together beat a lone blue one', () => {
    const s = game(['Test Red Blue Ox', 'Test Red Ox', 'Test Blue Ox', 'Test Blue Ox']);
    expect(onBattlefield(s)).toBe(false); // red 2, blue 3
    const t = game(['Test Red Blue Ox', 'Test Red Ox', 'Test Red Ox', 'Test Blue Ox']);
    expect(onBattlefield(t)).toBe(true); // red 3, blue 2
    expect(power(t, 'Test White Ox')).toBe(3);
  });

  it('negative: colorless permanents count for no color; with none of the chosen color it is a tie at zero and the enchantment goes', () => {
    const s = game(['Test Grey Ox', 'Test Grey Ox']);
    expect(onBattlefield(s)).toBe(false);
  });

  it('negative: only the chosen player\'s permanents count: my own red permanents do not help', () => {
    const s = game(['Test Blue Ox'], ['Test Red Ox', 'Test Red Ox']);
    expect(onBattlefield(s)).toBe(false);
  });

  it('CR 603.8: when the chosen player loses the lead the state trigger sacrifices it once the trigger resolves; the bonus is gone with it', () => {
    let s = game(['Test Red Ox', 'Test Red Ox', 'Test Blue Ox']);
    expect(onBattlefield(s)).toBe(true);
    s = resolveAll(cast(s, 'Test Doom Word', { targets: [[obj(find(s, 'Test Red Ox', 'battlefield', 'p2'))]] }));
    expect(onBattlefield(s)).toBe(false);
    expect(power(s, 'Test White Ox')).toBe(2);
  });
});
