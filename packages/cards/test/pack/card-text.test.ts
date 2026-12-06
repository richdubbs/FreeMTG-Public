/** Design 11.4 "Stored form = no Oracle text" and updates.md "No Wizards or Scryfall content in packs": free text and contained card text. */
import { describe, expect, it } from 'vitest';
import { STORED_REASON, cardTextIn, freeTextIn, storedForm } from '../../src/pack/card-text';
import { faceLines } from '../../src/pack/face-lines';
import { fixture, manualTriggerCard } from './support';

const bolt = () => fixture('Lightning Bolt');
const entry = (abilities: Record<string, unknown>[]) => ({ faces: [{ abilities }] });

describe('design 11.4: card text never enters a pack', () => {
  it('cardTextIn flags a string that CONTAINS the name, the printed text or the parser\'s "~" line (not only equal strings)', () => {
    const c = bolt();
    expect(cardTextIn(entry([{ as: 'Lightning Bolt needs a shapeshift effect' }]), c)).not.toBeNull();
    expect(cardTextIn(entry([{ x: 'cannot represent "Lightning Bolt deals 3 damage to any target." exactly' }]), c)).not.toBeNull();
    expect(cardTextIn(entry([{ x: 'cannot represent "~ deals 3 damage to any target." exactly' }]), c)).not.toBeNull();
    expect(cardTextIn(entry([{ x: '~ deals 3 damage' }]), c)).not.toBeNull();
    expect(cardTextIn(entry([{ x: 'lightning bolt' }]), c)).toBe('lightning bolt');
    expect(cardTextIn(entry([{ x: 'damage to any target' }]), c)).toBe('damage to any target');
  });
  it('cardTextIn leaves structure alone: ops, refs, ids, and rules vocabulary the text also uses (CR 205 types, CR 702 keywords)', () => {
    expect(cardTextIn(entry([{ op: 'damage', ref: 'target', id: 't0' }]), bolt())).toBeNull();
    expect(cardTextIn(entry([{ types: ['Planeswalker'] }]), fixture('Lava Axe'))).toBeNull();
    expect(cardTextIn(entry([{ keyword: 'double strike' }]), fixture('Mirran Crusader'))).toBeNull();
  });
  it('storedForm replaces every free-text reason (manual abilities and manual steps) by the fixed placeholder', () => {
    const s = storedForm({ kind: 'manual', shape: 'spell', reason: 'cannot represent "~ deals 3 damage to any target." exactly', src: [0],
      effect: { steps: [{ op: 'manual', reason: 'Lightning Bolt deals 3 damage', text: 'x' }] } });
    expect(JSON.stringify(s)).not.toMatch(/deals 3 damage|Lightning/);
    expect(freeTextIn(s)).toBeNull();
    expect(s['reason']).toBe(STORED_REASON);
  });
  it('faceLines: the parser\'s lines, "~" for the card\'s own name', () => {
    expect(faceLines(bolt())).toEqual([['~ deals 3 damage to any target.']]);
    expect(faceLines(manualTriggerCard())[0]![0]).toMatch(/^Whenever ~ snorkels a quux/);
  });
});
