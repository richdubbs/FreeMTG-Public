/** The compleated keyword's meaning (CR 702.150a): two fewer loyalty counters for each Phyrexian symbol paid with life, not "per life paid". */
import { describe, expect, it } from 'vitest';
import { keywordSymbolAndMeaning } from '../../src/board/cardSymbols';

describe('compleated meaning', () => {
  it('counts the Phyrexian symbols paid with life, not each life paid', () => {
    const m = keywordSymbolAndMeaning('compleated').meaning;
    expect(m).toContain('for each symbol paid that way');
    expect(m).not.toMatch(/per life paid/);
  });
});
