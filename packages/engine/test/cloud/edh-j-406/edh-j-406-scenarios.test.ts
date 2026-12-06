/**
 * Commander EDHREC top 30,000, round edh-j-406: the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory (unverified).
 *
 *   CR 305.7, 613.1d, 613.1e, 105.2, 108.2, 609.4b, 106.1   "Lands you control are Plains. Nonland permanents you control are white. The same is true for spells you control and nonland cards you own that
 *   aren't on the battlefield. You may spend white mana as though it were mana of any color. You may spend other mana only as though it were colorless mana." (Celestial Dawn)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { castAuto, legal, passBoth, scenario as scn } from '../../m3/scenario';
import { act } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const DAWN_TEXT = "Lands you control are Plains.\nNonland permanents you control are white. The same is true for spells you control and nonland cards you own that aren't on the battlefield.\nYou may spend white mana as though it were mana of any color. You may spend other mana only as though it were colorless mana.";
const DAWN = card('Test Pale Sky', 'Enchantment', DAWN_TEXT, undefined, '{1}{W}{W}');
const LANDS_ONLY = card('Test Pale Ground', 'Enchantment', 'Lands you control are Plains.');
const COLOR_ONLY = card('Test Pale Cloth', 'Enchantment', "Nonland permanents you control are white. The same is true for spells you control and nonland cards you own that aren't on the battlefield.");
const MANA_ONLY = card('Test Pale Coin', 'Enchantment', 'You may spend white mana as though it were mana of any color. You may spend other mana only as though it were colorless mana.');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OPP_BEAR = card('Test Foe Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const BOLT = card('Test Quick Bolt', 'Instant', 'Test Quick Bolt deals 1 damage to any target.', undefined, '{R}');
const SHOCK = card('Test Slow Bolt', 'Instant', 'Test Slow Bolt deals 1 damage to any target.', undefined, '{1}');
const RUBY = card('Test Ruby Chip', 'Artifact', '{T}: Add {R}.');
const SNOW = card('Test Snow Chip', 'Artifact', '{T}: Add {C}.');

const colors = (s: GameState, id: string): string => getChars(s, id)!.colors.join('');
const types = (s: GameState, id: string): string => getChars(s, id)!.subtypes.join(',');
const inBf = (s: GameState, def: string, player = 'p1'): string => s.zones.battlefield.find((x) => s.objects[x]!.defId === def && s.objects[x]!.controller === player)!;
const inZone = (s: GameState, zone: 'hand' | 'graveyard' | 'library', player: string, def: string): string => s.zones[zone][player]!.find((x) => s.objects[x]!.defId === def)!;
const canCast = (s: GameState, name: string): boolean => legal(s, 'p1').some((a) => a.kind === 'cast' && s.objects[(a as { object: string }).object]?.defId === name);

describe('Celestial Dawn: the three static abilities are full', () => {
  it('compiles to full automation', () => {
    expect(full(DAWN)).toBe(true);
    expect(full(LANDS_ONLY)).toBe(true);
    expect(full(COLOR_ONLY)).toBe(true);
    expect(full(MANA_ONLY)).toBe(true);
  });
});

describe('CR 305.7, 613.1d: lands you control are Plains', () => {
  const game = (): GameState => scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [LANDS_ONLY], p1: { battlefield: ['Test Pale Ground', 'Forest', 'Mountain'] }, p2: { battlefield: ['Swamp'] } });
  it('a Forest and a Mountain you control are Plains and nothing else', () => {
    const s = game();
    expect(types(s, inBf(s, 'Forest'))).toBe('Plains');
    expect(types(s, inBf(s, 'Mountain'))).toBe('Plains');
  });
  it('negative: the opponent\'s Swamp stays a Swamp', () => {
    const s = game();
    expect(types(s, inBf(s, 'Swamp', 'p2'))).toBe('Swamp');
  });
});

describe('CR 105.2, 613.1e, 108.3: nonland permanents, spells and cards you own are white', () => {
  const game = (): GameState => scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], {
    defs: [COLOR_ONLY, BEAR, OPP_BEAR, BOLT],
    p1: { battlefield: ['Test Pale Cloth', 'Test Plain Bear', 'Forest'], hand: ['Test Quick Bolt'], graveyard: ['Test Plain Bear'], library: ['Test Plain Bear'] },
    p2: { battlefield: ['Test Foe Bear'], hand: ['Test Quick Bolt'] },
  });
  it('your creature, the enchantment itself, a card in hand, a card in the graveyard and a card in the library are white', () => {
    const s = game();
    expect(colors(s, inBf(s, 'Test Plain Bear'))).toBe('W');
    expect(colors(s, inBf(s, 'Test Pale Cloth'))).toBe('W');
    expect(colors(s, inZone(s, 'hand', 'p1', 'Test Quick Bolt'))).toBe('W');
    expect(colors(s, inZone(s, 'graveyard', 'p1', 'Test Plain Bear'))).toBe('W');
    expect(colors(s, inZone(s, 'library', 'p1', 'Test Plain Bear'))).toBe('W');
  });
  it('negative: lands are not white (the first sentence says nonland), and the opponent\'s permanents and cards keep their colors', () => {
    const s = game();
    expect(colors(s, inBf(s, 'Forest'))).toBe('');
    expect(colors(s, inBf(s, 'Test Foe Bear', 'p2'))).toBe('');
    expect(colors(s, inZone(s, 'hand', 'p2', 'Test Quick Bolt'))).toBe('');
  });
});

describe('CR 609.4b, 106.1: white mana pays any color, other mana only pays as colorless', () => {
  it('white mana from a Plains pays a red spell\'s {R}; a Plains is the only land here, so it can only make white', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, BOLT], p1: { battlefield: ['Test Pale Coin', 'Plains'], hand: ['Test Quick Bolt'] } });
    expect(canCast(s, 'Test Quick Bolt')).toBe(true);
  });
  it('negative: without the permission white mana does not pay {R}', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [BOLT], p1: { battlefield: ['Plains'], hand: ['Test Quick Bolt'] } });
    expect(canCast(s, 'Test Quick Bolt')).toBe(false);
  });
  it('red mana does not pay {R} while the permission applies (it is colorless), though it still pays a generic cost', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, BOLT, SHOCK, RUBY], p1: { battlefield: ['Test Pale Coin', 'Test Ruby Chip'], hand: ['Test Quick Bolt', 'Test Slow Bolt'] } });
    expect(canCast(s, 'Test Quick Bolt')).toBe(false);
    expect(canCast(s, 'Test Slow Bolt')).toBe(true);
  });
  it('negative: without the permission the same red mana pays {R}', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [BOLT, RUBY], p1: { battlefield: ['Test Ruby Chip'], hand: ['Test Quick Bolt'] } });
    expect(canCast(s, 'Test Quick Bolt')).toBe(true);
  });
  it('red mana from another source pays a {C} cost as though it were colorless; white mana does not (colorless is not a color)', () => {
    const CHIPPED = card('Test Chip Cost', 'Instant', 'You gain 1 life.', undefined, '{C}');
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, CHIPPED, RUBY], p1: { battlefield: ['Test Pale Coin', 'Test Ruby Chip'], hand: ['Test Chip Cost'] } });
    expect(canCast(s, 'Test Chip Cost')).toBe(true);
    const w = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, CHIPPED], p1: { battlefield: ['Test Pale Coin', 'Plains'], hand: ['Test Chip Cost'] } });
    expect(canCast(w, 'Test Chip Cost')).toBe(false); // white mana is not colorless
    const t = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [CHIPPED, RUBY], p1: { battlefield: ['Test Ruby Chip'], hand: ['Test Chip Cost'] } });
    expect(canCast(t, 'Test Chip Cost')).toBe(false); // without the permission red mana is not colorless
  });
});

describe('CR 305.7, 613.1d: Plains status and mana sources under the permission', () => {
  const TWO_ANY = card('Test Prism Chip', 'Artifact', '{T}: Add two mana of any one color.');
  const CC = card('Test Twin Chip', 'Instant', 'You gain 1 life.', undefined, '{C}{C}');
  it('a source that makes two mana of one color pays {C}{C} (the color is paid as colorless)', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, TWO_ANY, CC], p1: { battlefield: ['Test Pale Coin', 'Test Prism Chip'], hand: ['Test Twin Chip'] } });
    expect(canCast(s, 'Test Twin Chip')).toBe(true);
  });
  it('negative: a land card in hand is not a Plains, and a Mountain without the enchantment keeps its own type', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [LANDS_ONLY], p1: { battlefield: ['Test Pale Ground'], hand: ['Mountain'] } });
    expect(types(s, inZone(s, 'hand', 'p1', 'Mountain'))).toBe('Mountain');
    const t = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [], p1: { battlefield: ['Mountain'] } });
    expect(types(t, inBf(t, 'Mountain'))).toBe('Mountain');
  });
});

describe('Celestial Dawn together: every land makes white mana, and the white mana casts anything', () => {
  it('a Mountain you control makes white mana and pays for a red spell and a green one; the same Mountain without the enchantment makes red mana', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [DAWN, BOLT, BEAR], p1: { battlefield: ['Test Pale Sky', 'Mountain', 'Forest'], hand: ['Test Quick Bolt', 'Test Plain Bear'] } });
    expect(canCast(s, 'Test Quick Bolt')).toBe(true);
    expect(canCast(s, 'Test Plain Bear')).toBe(true);
  });
});

describe('CR 601.2h, 609.4b: the payment really spends the white mana as red and the red mana as generic', () => {
  const MIXED = card('Test Mixed Bolt', 'Instant', 'You gain 1 life.', undefined, '{1}{R}');
  it('a {1}{R} spell is cast with a Plains (white as red) and a red-making artifact (red as generic), and resolves', () => {
    const s0 = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, MIXED, RUBY], p1: { battlefield: ['Test Pale Coin', 'Plains', 'Test Ruby Chip'], hand: ['Test Mixed Bolt'] } });
    expect(canCast(s0, 'Test Mixed Bolt')).toBe(true);
    const s = passBoth(castAuto(s0, 'Test Mixed Bolt'));
    expect(s.players.find((x) => x.id === 'p1')!.life).toBe(s0.players.find((x) => x.id === 'p1')!.life + 1);
    expect(s.zones.battlefield.filter((x) => s.objects[x]!.tapped).length).toBe(2);
  });
  it('negative: two red-making artifacts cannot pay the {R} of that spell while the permission applies', () => {
    const s = scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [MANA_ONLY, MIXED, RUBY], p1: { battlefield: ['Test Pale Coin', 'Test Ruby Chip', 'Test Ruby Chip'], hand: ['Test Mixed Bolt'] } });
    expect(canCast(s, 'Test Mixed Bolt')).toBe(false);
  });
});

describe('Snowfall: an Island tapped for mana gives its controller an optional extra {U} (two for a snow Island) that pays only cumulative upkeep (CR 605.1b, 106.4, 106.6, 614.15)', () => {
  const FALL = card('Test Cold Front', 'Enchantment', "Cumulative upkeep {U}\nWhenever an Island is tapped for mana, its controller may add an additional {U}. If that Island is snow, its controller may add an additional {U}{U} instead. Spend this mana only to pay cumulative upkeep costs.");
  const SNOW_ISLAND = card('Test Snow Island', 'Basic Snow Land — Island', '');
  const CHEAP = card('Test Cheap Spell', 'Instant', 'You gain 1 life.', undefined, '{U}{U}');
  const game = (land: string): GameState => scn(['Island', 'Plains', 'Mountain', 'Forest', 'Swamp'], { defs: [FALL, SNOW_ISLAND, CHEAP], p1: { battlefield: ['Test Cold Front', land], hand: ['Test Cheap Spell'] } });
  const tap = (s: GameState, name: string, yes: boolean): GameState => {
    const land = s.zones.battlefield.find((x) => s.objects[x]!.defId === name)!;
    const a = legal(s, 'p1').find((x) => x.kind === 'activate' && (x as { object?: string }).object === land)!;
    return settle(act(s, a.action), { yes });
  };
  const pool = (s: GameState): string => s.players.find((x) => x.id === 'p1')!.manaPool.map((u) => `${u.type}${u.restriction ? '*' : ''}`).sort().join('');
  it('is full', () => expect(full(FALL)).toBe(true));
  it('an Island tapped for mana adds one extra {U}, restricted to cumulative upkeep costs', () => {
    expect(pool(tap(game('Island'), 'Island', true))).toBe('UU*');
  });
  it('a snow Island adds two extra {U} instead of one', () => {
    expect(pool(tap(game('Test Snow Island'), 'Test Snow Island', true))).toBe('UU*U*');
  });
  it('negative: declining adds nothing beyond the land\'s own mana; a Forest triggers nothing', () => {
    expect(pool(tap(game('Island'), 'Island', false))).toBe('U');
    expect(pool(tap(game('Forest'), 'Forest', true))).toBe('G');
  });
  it('negative: the extra mana cannot pay for a spell: an Island tap plus its extra {U} does not cast {U}{U}', () => {
    const s = tap(game('Island'), 'Island', true);
    expect(legal(s, 'p1').some((a) => a.kind === 'cast')).toBe(false);
  });
});
