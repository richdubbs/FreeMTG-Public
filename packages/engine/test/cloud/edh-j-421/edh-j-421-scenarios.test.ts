/**
 * Round edh-j-421 (Commander replacement worker; code edhj421): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. Each test is named after the rule it checks, with its negative cases and the Scryfall rulings (2023-06-16). CR cites from memory, unverified.
 *
 *   CR 613.1f, 605.1a, 609.4b, 602.2b   Sharkey, Tyrant of the Shire ("~ has all activated abilities of lands your opponents control except mana abilities." /
 *                                       "Mana of any type can be spent to activate ~'s abilities.")
 */
import { describe, expect, it } from 'vitest';
import type { GameState, TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act } from '../../m3/scenario';
import { activations, card, drive, find, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const player = (id: 'p1' | 'p2'): TargetChoice => ({ kind: 'player', id });

const SHARK = card('Test Shark Tyrant', 'Legendary Creature — Shark', 'Activated abilities of lands your opponents control can\'t be activated unless they\'re mana abilities.\nTest Shark Tyrant has all activated abilities of lands your opponents control except mana abilities.\nMana of any type can be spent to activate Test Shark Tyrant\'s abilities.', '{1}{U}', ['2', '2']);
const ODD = card('Test Odd Land', 'Land', '{T}: Add {C}.\n{R}, {T}: This land deals 1 damage to any target.');
const RELIC = card('Test Spark Relic', 'Artifact', '{R}, {T}: This artifact deals 1 damage to any target.', '{2}');
const defs = [SHARK, ODD, RELIC];

const game = (p1: string[], extra: { p1hand?: string[] } = {}): GameState =>
  scenario(['Plains', 'Island'], { defs, p1: { battlefield: ['Test Shark Tyrant', ...p1], ...(extra.p1hand ? { hand: extra.p1hand } : {}) }, p2: { battlefield: ['Test Odd Land'] } });
const usable = (s: GameState, name: string): number => activations(s, name).length;
const abilitiesOf = (s: GameState, name: string) => getChars(s, find(s, name, 'battlefield', 'p1'))!.abilities.filter((a) => a.def.kind === 'activated');

describe('CR 613.1f, 605.1a, 609.4b: Sharkey, Tyrant of the Shire', () => {
  it('is full', () => expect(full(SHARK), JSON.stringify(SHARK.automation)).toBe(true));

  it('CR 613.1f: has the opponent land\'s activated ability that is not a mana ability ("this land" is Sharkey); the land\'s own mana ability is not gained (ruling 2023-06-16)', () => {
    const s = game(['Plains']);
    const gained = abilitiesOf(s, 'Test Shark Tyrant');
    expect(gained.length).toBe(1);
    expect((gained[0]!.def as { isMana?: boolean }).isMana).not.toBe(true);
    expect(activations(s, 'Test Shark Tyrant', true).length).toBe(0);
  });

  it('CR 609.4b, 602.2b: mana of any type pays the colored {R} of the gained ability (a Plains); the ability resolves for 1 damage', () => {
    const s0 = game(['Plains']);
    expect(usable(s0, 'Test Shark Tyrant')).toBe(1);
    let s = act(s0, activations(s0, 'Test Shark Tyrant')[0]!.action as never);
    s = resolveAll(drive(s, { targets: [[player('p2')]] }));
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(s.objects[find(s, 'Test Shark Tyrant', 'battlefield', 'p1')]!.tapped).toBe(true);
    expect(s.objects[find(s, 'Test Odd Land', 'battlefield', 'p2')]!.tapped).toBe(false);
  });

  it('negative: with no mana to pay, the gained ability is not offered', () => {
    expect(usable(game([]), 'Test Shark Tyrant')).toBe(0);
  });

  it('negative: your own lands\' abilities are not gained (only lands your opponents control)', () => {
    const s = scenario(['Plains'], { defs, p1: { battlefield: ['Test Shark Tyrant', 'Test Odd Land', 'Plains', 'Plains'] }, p2: { battlefield: ['Plains'] } });
    expect(abilitiesOf(s, 'Test Shark Tyrant').length).toBe(0);
    expect(usable(s, 'Test Shark Tyrant')).toBe(0);
  });

  it('negative: "any type" covers only Sharkey\'s abilities: another permanent\'s {R} is still paid with red mana only', () => {
    const s = scenario(['Plains', 'Mountain'], { defs, p1: { battlefield: ['Test Shark Tyrant', 'Test Spark Relic', 'Plains'] }, p2: { battlefield: [] } });
    expect(usable(s, 'Test Spark Relic')).toBe(0);
    const t = scenario(['Plains', 'Mountain'], { defs, p1: { battlefield: ['Test Shark Tyrant', 'Test Spark Relic', 'Mountain'] }, p2: { battlefield: [] } });
    expect(usable(t, 'Test Spark Relic')).toBe(1);
  });

  it('CR 613.1f: each opposing land gives its own copy: two Odd Lands give two activated abilities, still no mana ability', () => {
    const s = scenario(['Plains'], { defs, p1: { battlefield: ['Test Shark Tyrant', 'Plains'] }, p2: { battlefield: ['Test Odd Land', 'Test Odd Land'] } });
    expect(abilitiesOf(s, 'Test Shark Tyrant').length).toBe(2);
    expect(activations(s, 'Test Shark Tyrant', true).length).toBe(0);
  });

  it('negative: an opponent\'s basic land has an intrinsic mana ability (CR 305.6): none of it is gained (ruling 2023-06-16)', () => {
    const s = scenario(['Plains'], { defs, p1: { battlefield: ['Test Shark Tyrant'] }, p2: { battlefield: ['Plains', 'Plains'] } });
    expect(abilitiesOf(s, 'Test Shark Tyrant').length).toBe(0);
    expect(activations(s, 'Test Shark Tyrant', true).length).toBe(0);
  });

  it('CR 106.1, 609.4b: a {C} cost is paid with coloured mana too (the six types are white, blue, black, red, green and colorless)', () => {
    const CL = card('Test Colorless Land', 'Land', '{C}, {T}: This land deals 1 damage to any target.');
    const s = scenario(['Plains'], { defs: [SHARK, CL], p1: { battlefield: ['Test Shark Tyrant', 'Plains'] }, p2: { battlefield: ['Test Colorless Land'] } });
    expect(usable(s, 'Test Shark Tyrant')).toBe(1);
  });
});
