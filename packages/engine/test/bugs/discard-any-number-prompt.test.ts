/**
 * "Discard any number of cards, then draw that many cards." (The Elder Dragon War chapter II, CR 701.9a, 608.2d): the question that picks the cards says they
 * are discarded, instead of a bare "choose 0 to N".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario, zoneNames } from '../m3/scenario';

const RUMMAGE = compileCard({ name: 'Test Rummage', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Discard any number of cards, then draw that many cards.', colors: [], keywords: [] } as OracleCard) as CardDef;

describe('discard any number of cards: the question says what the chosen cards are for', () => {
  it('CR 701.9a: the prompt says "to discard"; the chosen cards are discarded and as many are drawn', () => {
    let s = scenario(['Plains', 'Island', 'Swamp'], { p1: { hand: ['Test Rummage', 'Plains', 'Island'], library: ['Swamp', 'Swamp', 'Swamp'] }, defs: [RUMMAGE] });
    s = castAuto(s, 'Test Rummage');
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { prompt: string }).prompt).toMatch(/choose 0 to 2 to discard/);
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Plains', 'hand', 'p1')] });
    expect(zoneNames(s, 'graveyard', 'p1').map((d) => s.defs[d]?.name ?? d)).toContain('Plains');
    expect(s.zones.hand.p1).toHaveLength(2);
  });
});
