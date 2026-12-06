/**
 * A library search or look with more cards than fit in one overlapping row while card pictures may overlap (Scryfall pictures off): 91 cards of a Commander
 * library left each card a 9px strip at 1366 x 768 and the last land could not be clicked. More than 30 cards now sit apart in rows, like the
 * pictures-on layout, whose rows scroll inside the stage (prompts.css `.prompt-stage-body:has(> .prompt-search.is-apart)`). Measured in Chromium.
 */
import { describe, expect, it } from 'vitest';

describe('a big card list where card pictures may overlap (Scryfall pictures off)', () => {
  it('overlaps a short list in one row, and lays a long one out apart in rows that scroll (91 cards in one row left each a 9px strip)', async () => {
    const { MAX_OVERLAPPING_CARDS, searchCardsApart } = await import('../../src/prompts/ChoicePrompts');
    expect(MAX_OVERLAPPING_CARDS).toBe(30);
    expect(searchCardsApart(true, 7)).toBe(false);
    expect(searchCardsApart(true, 30)).toBe(false);
    expect(searchCardsApart(true, 31)).toBe(true);
    expect(searchCardsApart(true, 99)).toBe(true);
  });

  it('never overlaps while Scryfall pictures can be on screen, whatever the count', async () => {
    const { searchCardsApart } = await import('../../src/prompts/ChoicePrompts');
    expect(searchCardsApart(false, 1)).toBe(true);
    expect(searchCardsApart(false, 99)).toBe(true);
  });
});
