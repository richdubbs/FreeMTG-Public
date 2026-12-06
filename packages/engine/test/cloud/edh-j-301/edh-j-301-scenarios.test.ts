/**
 * edh-j-301: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings), in four-player games. Each test is named after the rule it checks,
 * with its negative case.
 *
 *   CR 502.3, 502.4, 400.7   "{T}: Add one mana of any color. During your next untap step, as you untap your permanents, return this land to its owner's hand." (Undiscovered Paradise)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';

const synthetic = (name: string, type: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '', type_line: type, oracle_text: text, colors: [] } as OracleCard);
const PARADISE = synthetic('Test Paradise', 'Land', "{T}: Add one mana of any color. During your next untap step, as you untap your permanents, return ~ to its owner's hand.");
const ROCK = synthetic('Test Rock', 'Land', '{T}: Add {G}.');
const idOf = (s: GameState, name: string, player: string): ObjectId => s.zones.battlefield.find((id) => getChars(s, id).name === name && s.objects[id]!.controller === player)!;
const tapForMana = (s0: GameState, id: ObjectId): GameState => {
  let s = act(s0, { type: 'activate', player: 'p1', source: id, ability: activatedAbilities(s0, s0.objects[id]!)[0]!.key } as never);
  if (s.pending?.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'G' } as never);
  return s;
};
const board = (): GameState => mpScenario({ players: 4, defs: [PARADISE, ROCK], zones: { p1: { battlefield: ['Test Paradise', 'Test Rock'] } } });

describe('CR 502.3, 502.4, 605.3b: "{T}: Add one mana of any color. During your next untap step, as you untap your permanents, return ~ to its owner\'s hand." (Undiscovered Paradise)', () => {
  it('compiles to a full mana ability', () => {
    expect(PARADISE.automation.level).toBe('full');
    expect(PARADISE.faces[0]!.abilities.some((a) => a.kind === 'activated' && a.isMana === true)).toBe(true);
  });

  it("returns to its owner's hand during its controller's next untap step, while the land beside it untaps (CR 502.3)", () => {
    let s = board();
    const paradise = idOf(s, 'Test Paradise', 'p1');
    s = tapForMana(s, paradise);
    s = tapForMana(s, idOf(s, 'Test Rock', 'p1'));
    expect(s.objects[paradise]!.tapped).toBe(true);
    // the three other players' untap steps leave it where it is (negative case: "your" next untap step)
    s = passUntil(s, (t) => t.turn.activePlayer === 'p4' && t.turn.step === 'upkeep', "the fourth player's upkeep");
    expect(s.zones.battlefield).toContain(paradise);
    expect(s.objects[paradise]!.tapped).toBe(true);
    s = passUntil(s, (t) => t.turn.activePlayer === 'p1' && t.turn.step === 'upkeep', "p1's next upkeep");
    expect(s.zones.battlefield).not.toContain(paradise);
    expect(s.zones.hand.p1!.some((id) => getChars(s, id).name === 'Test Paradise')).toBe(true);
    const rock = idOf(s, 'Test Rock', 'p1');
    expect(s.objects[rock]!.tapped).toBe(false);
  });

  it("marks only the source, for its controller's untap step (CR 502.3); another land that taps for mana stays", () => {
    let s = board();
    const paradise = idOf(s, 'Test Paradise', 'p1');
    const rock = idOf(s, 'Test Rock', 'p1');
    s = tapForMana(s, paradise);
    s = tapForMana(s, rock);
    expect(s.objects[paradise]!.returnAtUntapOf).toBe('p1');
    expect(s.objects[rock]!.returnAtUntapOf).toBeUndefined();
    s = passUntil(s, (t) => t.turn.activePlayer === 'p1' && t.turn.step === 'upkeep' && t.turn.number > s.turn.number, "p1's next upkeep");
    expect(s.zones.battlefield).toContain(rock);
    expect(s.zones.battlefield).not.toContain(paradise);
  });
});
