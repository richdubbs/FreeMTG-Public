/**
 * An ability on the stack whose card prints an em dash ("Cycling—Pay 2 life.", Street Wraith, CR 702.29a) reads with that dash, not the parser's normalized "--".
 */
import type { CardDef, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { stackItems } from '../../src/board/model';
import { act, legal, scenario } from '../../../engine/test/m3/scenario';

const WRAITH: CardDef = compileCard({ name: 'Street Wraith', layout: 'normal', mana_cost: '{3}{B}{B}', type_line: 'Creature — Wraith', oracle_text: 'Swampwalk (This creature can\'t be blocked as long as defending player controls a Swamp.)\nCycling—Pay 2 life. (Pay 2 life, Discard this card: Draw a card.)', colors: [], keywords: [], power: '3', toughness: '4' } as OracleCard);

describe('stack text of a cycling ability with a dash', () => {
  it('shows "Cycling—Pay 2 life." to both players', () => {
    let s = scenario([], { defs: [WRAITH], p1: { hand: ['Street Wraith'] } });
    s = act(s, legal(s, 'p1').find((a) => a.label.startsWith('Street Wraith: Cycling'))!.action);
    for (const p of ['p1', 'p2'] as const) expect(stackItems(viewFor(s, p)).map((i) => i.text)).toEqual(['Cycling—Pay 2 life.']);
  });
});
