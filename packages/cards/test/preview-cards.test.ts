/** Built-in preview cards fallback and Scryfall "future"-legality handling for unreleased Standard expansions. */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '@openmtg/engine';
import { mergePreviewCards } from '../src/database';
import { validateDeck } from '../src/formats';
import type { IndexedCard } from '../src/legalities';
import { NameIndex } from '../src/name-index';
import previewCards from '../src/preview-cards.json';

describe('built-in preview cards', () => {
  it('contains all seven Nauctis preview cards without image URLs or artist fields', () => {
    const names = (previewCards as Array<Record<string, unknown>>).map((c) => c.name);
    expect(names).toEqual([
      'Abyssal Lotus',
      'Calmwater Mentor',
      'Goramou the Coral-Taken',
      'Ring of Unity',
      'Salinae, the Ocean Mother',
      'Shimmering Citadel',
      'Tecton, Malignant Ruin',
    ]);
    for (const card of previewCards as Array<Record<string, unknown>>) {
      expect(card).not.toHaveProperty('image_uris');
      expect(card).not.toHaveProperty('artist');
    }
  });

  it('seeds missing preview cards without overriding existing entries in the index', () => {
    const existing: OracleCard = {
      oracle_id: 'custom-id',
      name: 'Salinae, the Ocean Mother',
      layout: 'normal',
      type_line: 'Legendary Creature — Whale God',
      oracle_text: 'Trample',
      power: '6',
      toughness: '8',
    };
    const index = new NameIndex();
    index.add(existing);

    mergePreviewCards(index);

    expect(index.get('Salinae, the Ocean Mother')?.power).toBe('6');
    expect(index.get('Calmwater Mentor')?.name).toBe('Calmwater Mentor');
    expect(index.get('Abyssal Lotus')?.name).toBe('Abyssal Lotus');
    expect(index.get('Goramou the Coral-Taken')?.name).toBe('Goramou the Coral-Taken');
    expect(index.get('Ring of Unity')?.name).toBe('Ring of Unity');
    expect(index.get('Shimmering Citadel')?.name).toBe('Shimmering Citadel');
    expect(index.get('Tecton, Malignant Ruin')?.name).toBe('Tecton, Malignant Ruin');
  });

  it('treats future-legal preview cards as legal in Standard and Commander, but not in Pauper', () => {
    const salinae = (previewCards as IndexedCard[]).find((c) => c.name === 'Salinae, the Ocean Mother')!;
    const lotus = (previewCards as IndexedCard[]).find((c) => c.name === 'Abyssal Lotus')!;
    const island: IndexedCard = {
      name: 'Island',
      layout: 'normal',
      type_line: 'Basic Land — Island',
      oracle_text: '',
      color_identity: ['U'],
      legalities: { standard: 'legal', commander: 'legal', pauper: 'legal' },
    };

    const std = validateDeck({ main: [{ count: 4, card: salinae }, { count: 4, card: lotus }, { count: 52, card: island }] }, 'standard');
    expect(std.valid).toBe(true);
    expect(std.problems).toEqual([]);

    const cmd = validateDeck({ commander: [{ count: 1, card: salinae }], main: [{ count: 1, card: lotus }, { count: 98, card: island }] }, 'commander');
    expect(cmd.valid).toBe(true);
    expect(cmd.problems).toEqual([]);

    const pauper = validateDeck({ main: [{ count: 4, card: salinae }, { count: 56, card: island }] }, 'pauper');
    expect(pauper.valid).toBe(false);
    expect(pauper.problems.some((p) => p.code === 'not-legal' && p.card === 'Salinae, the Ocean Mother')).toBe(true);
  });
});
