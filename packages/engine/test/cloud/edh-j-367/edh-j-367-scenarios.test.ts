/**
 * edh-j-367 (Commander effort, replacement worker K3): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified.
 *
 *   CR 611.3a, 613.1d, 613.1f, 613.4b, 202.3, 400.7, 514.2   "Each noncreature artifact loses all abilities and becomes an artifact creature with power and toughness each equal to its mana value.
 *                                                           If this enchantment leaves the battlefield, this effect continues until end of turn." (Titania's Song)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { advanceTo, scenario } from '../../m5/helpers';
import { cast, resolveAll } from '../../m5/cr-examples/helpers';
import { synthetic } from '../../m6/costs/support';

const SONG = synthetic('Test Hymn', 'Enchantment', '{1}', 'Each noncreature artifact loses all abilities and becomes an artifact creature with power and toughness each equal to its mana value. If this enchantment leaves the battlefield, this effect continues until end of turn.');
const TRINKET = synthetic('Test Trinket', 'Artifact', '{3}', '{T}: Add {C}.');
const GOLEM = synthetic('Test Golem', 'Artifact Creature — Golem', '{2}', 'Flying', { power: '2', toughness: '2' });
const BAUBLE = synthetic('Test Bauble', 'Artifact', '{1}', '{T}: Add {C}.');
const SMASH = synthetic('Test Smash', 'Instant', '{0}', 'Destroy target enchantment.');
const GIFT = synthetic('Test Gift', 'Instant', '{0}', 'Target creature gains flying until end of turn.');
const DEFS = [GIFT, SONG, TRINKET, GOLEM, BAUBLE, SMASH];

const onBf = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => getChars(s, id).name === name)!;
const start = (): GameState => scenario(['Forest'], { p1: { battlefield: ['Forest', 'Test Hymn', 'Test Trinket', 'Test Golem'], hand: ['Test Smash', 'Test Bauble', 'Test Gift'] }, defs: DEFS });
const smash = (s: GameState): GameState => resolveAll(cast(s, 'Test Smash', [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: onBf(s, 'Test Hymn') }] }]));

describe('edh-j-367: the reading is automated', () => {
  it('the synthetic enchantment compiles without a manual ability', () => {
    expect(SONG.faces[0]!.abilities.filter((a) => a.kind === 'manual')).toEqual([]);
  });
});

describe('CR 613.1d, 613.1f, 613.4b, 202.3: while the enchantment is on the battlefield', () => {
  it('a noncreature artifact is an artifact creature with power and toughness equal to its mana value and no abilities', () => {
    const s = start();
    const c = getChars(s, onBf(s, 'Test Trinket'));
    expect(c.types).toContain('Creature');
    expect(c.types).toContain('Artifact');
    expect([Number(c.power), Number(c.toughness)]).toEqual([3, 3]);
    expect(c.abilities.filter((a) => a.def.kind === 'activated')).toEqual([]);
  });
  it('negative: an artifact creature already is a creature, so it is not affected and keeps its size and its flying', () => {
    const s = start();
    const c = getChars(s, onBf(s, 'Test Golem'));
    expect([Number(c.power), Number(c.toughness)]).toEqual([2, 2]);
    expect(c.keywords.some((k) => k.keyword === 'flying')).toBe(true);
  });
  it('negative: the enchantment itself is not an artifact and stays an enchantment', () => {
    const s = start();
    expect(getChars(s, onBf(s, 'Test Hymn')).types).not.toContain('Creature');
  });
  it('an artifact that enters later is affected too (the set is judged as the layers apply, CR 611.3a)', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Bauble'));
    const c = getChars(s, onBf(s, 'Test Bauble'));
    expect(c.types).toContain('Creature');
    expect([Number(c.power), Number(c.toughness)]).toEqual([1, 1]);
  });
});

describe('CR 611.3a, 400.7, 514.2: when the enchantment leaves the battlefield', () => {
  it('the artifacts stay artifact creatures with their power and toughness until end of turn, and are plain artifacts again the next turn', () => {
    let s = smash(start());
    expect(s.zones.battlefield.some((id) => getChars(s, id).name === 'Test Hymn')).toBe(false);
    const c = getChars(s, onBf(s, 'Test Trinket'));
    expect(c.types).toContain('Creature');
    expect([Number(c.power), Number(c.toughness)]).toEqual([3, 3]);
    expect(c.abilities.filter((a) => a.def.kind === 'activated')).toEqual([]);
    s = advanceTo(s, s.turn.number + 1, 'upkeep');
    const later = getChars(s, onBf(s, 'Test Trinket'));
    expect(later.types).not.toContain('Creature');
    expect(later.abilities.filter((a) => a.def.kind === 'activated').length).toBe(1);
  });
  it('CR 613.7a: the continuing effect keeps the timestamp of the enchantment, so an effect made after it still applies on top (flying granted to the artifact creature is kept)', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Gift', [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: onBf(s, 'Test Trinket') }] }]));
    expect(getChars(s, onBf(s, 'Test Trinket')).keywords.some((k) => k.keyword === 'flying')).toBe(true);
    s = smash(s);
    const c = getChars(s, onBf(s, 'Test Trinket'));
    expect(c.keywords.some((k) => k.keyword === 'flying')).toBe(true);
    expect([Number(c.power), Number(c.toughness)]).toEqual([3, 3]);
  });
  it('negative: while the enchantment stays, the effect does not end with the turn', () => {
    let s = start();
    s = advanceTo(s, s.turn.number + 1, 'upkeep');
    expect(getChars(s, onBf(s, 'Test Trinket')).types).toContain('Creature');
  });
});
