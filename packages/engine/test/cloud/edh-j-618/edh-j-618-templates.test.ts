/**
 * Round edh-j-618: the readings it added to existing pieces (no new template): "those cards" for the cards an exile of the top cards of a library put into exile (the `ExiledTop`
 * group), "<kind> card among those cards" in a count, "it" after "exiled with ~" naming the object itself, and the link of a die-roll table that reads the cards its own ability exiles.
 * Wordings are invented (design 6.10). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import review from '../../m5/golden/cards/edh-j-618-review.json';

const level = (type: string, text: string): string => compileCard({ name: 'Test Example', layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard).automation.level;
const EXILE = 'Exile the top four cards of your library.';

describe('edh-j-618: the readings added to existing pieces', () => {
  it('"a land card from among those cards" after an exile of the top cards is the exiled group (as "from among them" is)', () => {
    expect(level('Sorcery', `${EXILE} You may put a land card from among those cards onto the battlefield.`)).toBe('full');
    expect(level('Sorcery', `${EXILE} You may put a land card from among them onto the battlefield.`)).toBe('full');
  });
  it('near miss: without an exile of the top cards before it, "those cards" names nothing and the sentence stays manual', () => {
    expect(level('Sorcery', 'You may put a land card from among those cards onto the battlefield.')).not.toBe('full');
    expect(level('Sorcery', `${EXILE} You may put two land cards from among those cards onto the battlefield.`)).not.toBe('full');
    expect(level('Sorcery', `${EXILE} You may put a land card from among those cards into your hand.`)).not.toBe('full');
  });
  it('"for each creature card among those cards" counts the cards that exile put into exile', () => {
    expect(level('Sorcery', `${EXILE} Create a 2/2 green Wolf creature token, then put a +1/+1 counter on it for each creature card among those cards.`)).toBe('full');
  });
  it('near miss: "among those cards" in a count with no exile of the top cards before it stays manual', () => {
    expect(level('Sorcery', 'Create a 2/2 green Wolf creature token, then put a +1/+1 counter on it for each creature card among those cards.')).not.toBe('full');
    expect(level('Sorcery', `${EXILE} Then reveal the top three cards of your library. Create a 2/2 green Wolf creature token, then put a +1/+1 counter on it for each creature card among those cards.`)).not.toBe('full');
    expect(level('Sorcery', 'Mill four cards. Create a 2/2 green Wolf creature token, then put a +1/+1 counter on it for each creature card among those cards.')).not.toBe('full');
  });
  it('"then sacrifice it" after "cards exiled with this enchantment" is the enchantment itself', () => {
    expect(level('Enchantment', `At the beginning of your upkeep, ${EXILE.toLowerCase().replace(/^./, (c) => c)} Put all permanent cards exiled with this enchantment onto the battlefield, then sacrifice it.`)).toBe('full');
  });
  it('the die-roll table keeps its own link: a face with a second exiling instruction is not linked', () => {
    const table = '1-9 | You may put a land card from among those cards onto the battlefield.\n10-20 | Put all permanent cards exiled with this enchantment onto the battlefield.';
    expect(level('Enchantment', `At the beginning of your upkeep, exile the top four cards of your library, then roll a d20.\n${table}`)).toBe('full');
    expect(level('Enchantment', `At the beginning of your upkeep, exile the top four cards of your library, then roll a d20.\n${table}\nWhen this enchantment enters, exile target creature.`)).not.toBe('full');
  });
  it('golden cards of the round are full', () => {
    const g = review as { card: string; expect?: string }[];
    expect(g.length).toBeGreaterThan(0);
    for (const x of g) expect(x.expect, x.card).toBe('full');
  });
});
