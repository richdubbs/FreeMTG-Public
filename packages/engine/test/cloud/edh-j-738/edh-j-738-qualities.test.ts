/**
 * edh-j-738: the protection qualities of the sticker sheets (rules/quality.ts), with their negative cases.
 *   CR 702.16a, 202.3   "protection from even / odd mana values": zero is even, so a land or a token is an even source
 *   CR 110.1, 702.16a   "protection from noncreature permanents": a permanent that is no creature; a spell is no permanent
 *   CR 205.3m, 702.73a  "protection from creatures with two or more creature types": a changeling has every creature type; a non-creature source never has them
 */
import { describe, expect, it } from 'vitest';
import { CREATURE_TYPES } from '../../../src/statics/subtypes';
import { hasQuality, parseQuality, type QualityTarget } from '../../../src/rules/quality';

const src = (o: Partial<QualityTarget>): QualityTarget => ({ colors: [], types: ['Creature'], subtypes: [], supertypes: [], onBattlefield: true, ...o });

describe('edh-j-738 qualities', () => {
  it('mana values: even and odd, zero is even, a source with no mana value matches neither', () => {
    expect(parseQuality('even mana values')).toBe('mv:even');
    expect(hasQuality(src({ manaValue: 4 }), 'mv:even')).toBe(true);
    expect(hasQuality(src({ manaValue: 0 }), 'mv:even')).toBe(true);
    expect(hasQuality(src({ manaValue: 3 }), 'mv:even')).toBe(false);
    expect(hasQuality(src({ manaValue: 3 }), parseQuality('odd mana values')!)).toBe(true);
    expect(hasQuality(src({ manaValue: 2 }), 'mv:odd')).toBe(false);
    expect(hasQuality(src({}), 'mv:even')).toBe(false);
  });
  it('noncreature permanents: an artifact is one; a creature, an instant spell and a spell of an artifact are not', () => {
    const q = parseQuality('noncreature permanents')!;
    expect(hasQuality(src({ types: ['Artifact'] }), q)).toBe(true);
    expect(hasQuality(src({ types: ['Land'] }), q)).toBe(true);
    expect(hasQuality(src({ types: ['Artifact', 'Creature'] }), q)).toBe(false);
    expect(hasQuality(src({ types: ['Instant'], isSpell: true }), q)).toBe(false);
    expect(hasQuality(src({ types: ['Artifact'], isSpell: true }), q)).toBe(false);
    expect(hasQuality(src({ types: ['Land'], onBattlefield: false }), q)).toBe(false); // a land card in hand (channel) is no permanent
    expect(hasQuality(src({ types: ['Land'], onBattlefield: undefined }), q)).toBe(false);
  });
  it('two or more creature types: Dryad Arbor has one creature type, a changeling has all, an artifact that is no creature has none', () => {
    const q = parseQuality('creatures with two or more creature types')!;
    expect(hasQuality(src({ subtypes: ['Elf', 'Warrior'] }), q)).toBe(true);
    expect(hasQuality(src({ subtypes: ['Elf'] }), q)).toBe(false);
    expect(hasQuality(src({ subtypes: CREATURE_TYPES.slice() }), q)).toBe(true); // a changeling has every creature type (CR 702.73a)
    expect(hasQuality(src({ types: ['Land', 'Creature'], subtypes: ['Forest', 'Dryad'] }), q)).toBe(false);
    expect(hasQuality(src({ types: ['Artifact'], subtypes: ['Equipment', 'Germ'] }), q)).toBe(false);
    expect(parseQuality('creatures with two creature types')).toBeNull();
  });
});
