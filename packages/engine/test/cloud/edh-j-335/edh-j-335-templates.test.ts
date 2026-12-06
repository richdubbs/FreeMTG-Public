/**
 * Round edh-j-335 (code edhj335): the templates of zz-cloud/edh-j-335.json compile their examples and refuse their counter-examples; the three equivalence families it added are
 * listed. CR cites are from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import { ALT_SITES, EQUIVALENCE_FAMILIES } from '../../../src/render/equivalence';

const compile = (text: string) => compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: 'Creature — Human', oracle_text: text, colors: [], power: '1', toughness: '1' } as OracleCard);
const level = (text: string): string => compile(text).automation.level;

describe('edhj335 templates', () => {
  it('"attach to it any number of ..." is automated', () => {
    expect(level('Whenever this creature attacks, attach to it any number of Auras on the battlefield.')).toBe('full');
  });
  it('"put any number of ... onto the battlefield attached to it" is automated', () => {
    expect(level('Whenever this creature attacks, you may put any number of Aura cards that could enchant it from your graveyard or hand onto the battlefield attached to it.')).toBe('full');
  });
  it('the whole Bruna trigger is automated', () => {
    expect(level('Whenever this creature attacks or blocks, you may attach to it any number of Auras on the battlefield and you may put onto the battlefield attached to it any number of Aura cards that could enchant it from your graveyard and/or hand.')).toBe('full');
  });
  it('"return any number of ... to the battlefield attached to target creature, then attach any number of ..." is automated', () => {
    expect(level('When this creature dies, return any number of Aura cards that were attached to it from your graveyard to the battlefield attached to target creature, then attach any number of Equipment that were attached to it to that creature.')).toBe('full');
  });
  it('negative: a single optional attach with no "any number" keeps its own meaning (one Aura, not any number)', () => {
    expect(level('Whenever this creature attacks, attach to it an Aura on the battlefield.')).not.toBe('full');
  });
  it('the families and alt counts are registered', () => {
    const ids = EQUIVALENCE_FAMILIES.map((f) => f.id);
    for (const id of ['attach-any-number-order', 'put-attached-any-number-order', 'could-enchant-before-zone', 'was-attached-before-zone', 'was-attached-to-it-again']) expect(ids).toContain(id);
    expect(ALT_SITES['np.ts']).toBeGreaterThanOrEqual(232);
  });
});
