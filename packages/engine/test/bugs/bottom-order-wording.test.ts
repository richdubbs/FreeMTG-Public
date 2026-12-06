/**
 * CR 401.4: cards put on the bottom of a library "in any order" are arranged by their owner. The question says they go on the bottom (Elder Pine of Jukai,
 * Terminus), so "the first one nearest the top" does not read as if they went on top.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, find, pass, scenario } from '../m3/scenario';

const sorcery = (name: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
const BOTTOM = sorcery('Test Sink', 'Put the top three cards of your library on the bottom of your library in any order.');
const ROCK = compileCard({ name: 'Test Rock', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', oracle_text: '', colors: [], keywords: [] } as unknown as OracleCard);

describe('ordering cards that go on the bottom of a library', () => {
  it('the question says the cards go on the bottom', () => {
    let s: GameState = scenario(['Island', 'Plains'], { defs: [BOTTOM, ROCK], p1: { hand: ['Test Sink'], library: ['Island', 'Test Rock', 'Plains'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Sink', 'hand') });
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('order');
    const prompt = (s.pending as { prompt: string }).prompt;
    expect(prompt).toBe('Test Sink: these cards go on the bottom of your library: put them in order, the first one nearest the top (the last one ends up at the very bottom).');
  }, 30000);
});
