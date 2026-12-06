/**
 * 10-76: a token's own quoted ability names the token, not the card that makes it (CR 111.4, 201.5): Basking Broodscale's "you may create a 0/1 colorless
 * Eldrazi Spawn creature token with "Sacrifice this token: Add {C}."" read "Sacrifice Basking Broodscale" in the question and the log.
 */
import { describe, expect, it } from 'vitest';
import { withName } from '../../src/effects/wording';

describe('10-76: "~" in a token\'s quoted ability', () => {
  it('reads "this token" inside the quotes and the card name outside them', () => {
    expect(withName('create a 0/1 colorless Eldrazi Spawn creature token with "Sacrifice ~: Add {C}."', 'Basking Broodscale'))
      .toBe('create a 0/1 colorless Eldrazi Spawn creature token with "Sacrifice this token: Add {C}."');
    expect(withName('~ deals 2 damage to any target.', 'Shock')).toBe('Shock deals 2 damage to any target.');
    expect(withName('create two 1/1 tokens with flying and "When ~ dies, draw a card." Then ~ gets +1/+1.', 'Test Card'))
      .toBe('create two 1/1 tokens with flying and "When this token dies, draw a card." Then Test Card gets +1/+1.');
  });
  it('keeps the card name in a quote that is not a token being made', () => {
    expect(withName('Creatures you control gain "{T}: ~ deals 1 damage to any target."', 'Test Card')).toBe('Creatures you control gain "{T}: Test Card deals 1 damage to any target."');
  });
});
