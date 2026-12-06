/** Search lists Un-set cards and cards legal in no format after the rest (SearchRow `odd`). */
import type { IndexedCard } from '@openmtg/cards';
import { describe, expect, it } from 'vitest';
import { oddCard, searchRow } from '../src/search-query';

const card = (over: Partial<IndexedCard>): IndexedCard =>
  ({ oracle_id: 'x', name: 'Card', layout: 'normal', type_line: 'Instant', oracle_text: '', cmc: 1, colors: [], color_identity: [], keywords: [], legalities: { legacy: 'legal' }, ...over }) as IndexedCard;

describe('odd cards', () => {
  it('an Un-set card is odd even when some format allows it; a card legal nowhere is odd; a playable card is not', () => {
    expect(oddCard(card({ name: '_____ Goblin', set_type: 'funny', legalities: { legacy: 'legal', commander: 'legal' } }))).toBe(true);
    expect(oddCard(card({ name: '1996 World Champion', set_type: 'memorabilia', legalities: { legacy: 'not_legal', vintage: 'banned' } }))).toBe(true);
    expect(oddCard(card({ name: 'Lightning Bolt', set_type: 'expansion', legalities: { modern: 'legal' } }))).toBe(false);
    expect(oddCard(card({ name: 'Black Lotus', set_type: 'core', legalities: { vintage: 'restricted', legacy: 'banned' } }))).toBe(false);
    expect(searchRow(card({ set_type: 'funny' })).odd).toBe(1);
    expect(searchRow(card({})).odd).toBe(0);
  });
});
