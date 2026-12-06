/** Folding of letters that NFKD keeps whole (Æ, Œ, ß), and the wording of a search the server cannot read. */
import { describe, expect, it } from 'vitest';
import type { IndexedCard } from '@openmtg/cards';
import { fold, parseSearch, searchRow } from '../src/search-query';

const card = (name: string): IndexedCard =>
  ({ name, oracle_id: name, layout: 'normal', type_line: 'Artifact', oracle_text: '', mana_cost: '{1}', cmc: 1, colors: [], color_identity: [], keywords: [], legalities: {} }) as unknown as IndexedCard;

function matches(q: string, name: string): boolean {
  const parsed = parseSearch({ q });
  if (typeof parsed === 'string') throw new Error(parsed);
  const row = searchRow(card(name));
  return parsed.tests.every((t) => t(row));
}

describe('search folding', () => {
  it('spells out the ligatures and the sharp s as Scryfall does', () => {
    expect(fold('Æther Vial')).toBe('aether vial');
    expect(fold('æther')).toBe('aether');
    expect(fold('Œuvre')).toBe('oeuvre');
    expect(fold('Straße')).toBe('strasse');
  });

  it('finds a card named with "Ae" from a query typed with Æ or æ, and the other way round', () => {
    expect(matches('Æther Vial', 'Aether Vial')).toBe(true);
    expect(matches('æther vial', 'Aether Vial')).toBe(true);
    expect(matches('aether', 'Æther Vial')).toBe(true);
    expect(matches('Æther', 'Ætherling')).toBe(true);
  });

  it('names an unclosed quote in words a player knows, not by the parameter name', () => {
    expect(parseSearch({ q: '"unclosed' })).toBe('The search has an opening quote without a closing one');
    expect(parseSearch({ name: '"x' })).toBe('The name search has an opening quote without a closing one');
    expect(parseSearch({ text: '"x' })).toBe('The rules-text search has an opening quote without a closing one');
    expect(parseSearch({ mv: 'abc' })).toMatch(/^Mana value must be/);
    expect(parseSearch({ pow: '>=x' })).toMatch(/^Power must be/);
    expect(parseSearch({ tou: '>=x' })).toMatch(/^Toughness must be/);
    expect(parseSearch({ colors: 'xyz' })).toMatch(/^Colors must be/);
    expect(parseSearch({ identity: 'xyz' })).toMatch(/^Color identity must be/);
  });
});
