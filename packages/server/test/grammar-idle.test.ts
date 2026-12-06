/** The compiler's grammars kept by content are let go once the server has not compiled a card for `GRAMMAR_IDLE_MS` (compiled.ts). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { grammarVariants, type OracleCard } from '@openmtg/engine';
import { compileOne, GRAMMAR_IDLE_MS } from '../src/compiled';

const card = (name: string, text: string): OracleCard => ({ name, layout: 'normal', type_line: 'Creature — Bear', mana_cost: '{1}{G}', oracle_text: text, colors: ['G'], power: '2', toughness: '2' }) as unknown as OracleCard;

describe('the grammars of the card compiler after a burst of compiling', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('are kept while cards are compiled, let go once the compiler was idle, and the next card compiles the same', () => {
    vi.useFakeTimers();
    const first = compileOne(card('Test Idle Bear', 'When this creature enters, draw a card.'));
    expect(grammarVariants()).toBeGreaterThan(0);
    vi.advanceTimersByTime(GRAMMAR_IDLE_MS / 2);
    compileOne(card('Test Idle Bear Two', 'Trample'));
    vi.advanceTimersByTime(GRAMMAR_IDLE_MS / 2 + 10);
    expect(grammarVariants()).toBeGreaterThan(0); // the second card started the wait again
    vi.advanceTimersByTime(GRAMMAR_IDLE_MS);
    expect(grammarVariants()).toBe(0);
    expect(JSON.stringify(compileOne(card('Test Idle Bear', 'When this creature enters, draw a card.')))).toBe(JSON.stringify(first));
  });
});
