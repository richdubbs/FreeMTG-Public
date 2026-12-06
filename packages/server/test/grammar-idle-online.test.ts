/**
 * The grammars kept by content are let go once nothing was compiled for `GRAMMAR_IDLE_MS`, also after a batch compiled through `compileCardsSafe` of
 * @openmtg/cards (a deck an online host prepares), not only through the server's `compileOne`.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { grammarVariants, type OracleCard } from '@openmtg/engine';
import { compileCardsSafe, GRAMMAR_IDLE_MS } from '@openmtg/cards';

const card = (name: string, text: string): OracleCard => ({ name, layout: 'normal', type_line: 'Creature — Bear', mana_cost: '{1}{G}', oracle_text: text, colors: ['G'], power: '2', toughness: '2' }) as unknown as OracleCard;

afterEach(() => {
  vi.useRealTimers();
});

it('a batch compiled with compileCardsSafe lets the grammars go after the idle wait', () => {
  vi.useFakeTimers();
  compileCardsSafe([card('Test Online Bear', 'When this creature enters, draw a card.'), card('Test Online Bear Two', 'Trample')]);
  expect(grammarVariants()).toBeGreaterThan(0);
  vi.advanceTimersByTime(GRAMMAR_IDLE_MS - 10);
  expect(grammarVariants()).toBeGreaterThan(0);
  vi.advanceTimersByTime(20);
  expect(grammarVariants()).toBe(0);
});

