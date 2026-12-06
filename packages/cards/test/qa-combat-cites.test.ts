/** The Commander deck check's wording and rule numbers: a Spacecraft without a power/toughness box (CR 903.3) and the sideboard rule (CR 903.5f). */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '@openmtg/engine';
import { checkCommanders } from '../src/formats/commander';
import { formatById } from '../src/formats/formats';

const c = (name: string, type_line: string, extra: Partial<OracleCard> = {}): OracleCard => ({ name, layout: 'normal', type_line, oracle_text: '', color_identity: [], ...extra }) as OracleCard;

describe('CR 903.3: a legendary Spacecraft needs a power/toughness box to be a commander', () => {
  it('the refusal says it is a Spacecraft without a power/toughness box', () => {
    const [p] = checkCommanders([c('The Eternity Elevator', 'Legendary Artifact — Spacecraft')], 'commander');
    expect(p?.code).toBe('not-a-commander');
    expect(p?.message).toBe("The Eternity Elevator can't be a commander: it is a Spacecraft without a power/toughness box.");
  });
  it('negative: a legendary artifact that is no Spacecraft keeps the general reason; a Spacecraft with a box is accepted', () => {
    expect(checkCommanders([c('Sol Ring', 'Legendary Artifact')], 'commander')[0]?.message).toBe("Sol Ring can't be a commander: it is not a legendary creature, Vehicle or Spacecraft.");
    expect(checkCommanders([c('Dawnsire', 'Legendary Artifact — Spacecraft', { power: '20', toughness: '20' })], 'commander')).toEqual([]);
  });
});

describe('CR 903.5f: Commander games do not use sideboards', () => {
  it('the Commander format cites 903.5f', () => {
    expect(formatById('commander').sideboard).toEqual({ count: 0, rule: 'CR 903.5f' });
  });
});
