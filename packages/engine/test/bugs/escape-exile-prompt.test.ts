/**
 * CR 702.138a, 118.3: escape's "Exile four other cards from your graveyard" asks with the number before the zone: "Exile 4 cards from your graveyard to pay
 * for Woe Strider.", not "Exile from your graveyard 4 ...". Real Oracle wording of Woe Strider.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const STRIDER = compileCard({
  name: 'Woe Strider', layout: 'normal', mana_cost: '{2}{B}', type_line: 'Creature — Horror', colors: ['B'], keywords: ['Escape'], power: '3', toughness: '2',
  oracle_text: 'When this creature enters, create a 0/1 white Goat creature token.\nSacrifice another creature: Scry 1.\nEscape—{3}{B}{B}, Exile four other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)\nThis creature escapes with two +1/+1 counters on it.',
} as OracleCard);

describe('escape: the exile question puts the number first', () => {
  it('Woe Strider with six other cards in the graveyard', () => {
    const s0 = scenario(['Swamp', 'Forest'], { defs: [STRIDER], p1: { battlefield: Array<string>(5).fill('Swamp'), graveyard: ['Woe Strider', 'Forest', 'Forest', 'Forest', 'Swamp', 'Swamp', 'Swamp'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Woe Strider', 'graveyard', 'p1'), method: 'escape' } as never);
    const prompts: string[] = [];
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'chooseObjects'; i++) {
      prompts.push(`${s.pending.kind}: ${(s.pending as { prompt?: string }).prompt ?? ''}`);
      if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    if (s.pending?.kind === 'chooseObjects') prompts.push(s.pending.prompt);
    expect(prompts).toContain('Exile 4 cards from your graveyard to pay for Woe Strider.');
  });
});
