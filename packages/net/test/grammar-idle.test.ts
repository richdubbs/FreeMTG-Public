/** A deck an online host prepares (`prepareDeck`) lets the compiler's grammars kept by content go once nothing was compiled for `GRAMMAR_IDLE_MS`. */
import { afterEach, expect, it, vi } from 'vitest';
import { grammarVariants } from '@openmtg/engine';
import { GRAMMAR_IDLE_MS } from '@openmtg/cards';
import { prepareDeck } from '../src/game/deck';
import { deck, fixtureDb } from './helpers';

afterEach(() => {
  vi.useRealTimers();
});

it('a deck prepared for an online game lets the grammars go after the idle wait', async () => {
  const cards = fixtureDb();
  vi.useFakeTimers();
  const r = await prepareDeck(deck({ Forest: 20, 'Llanowar Elves': 10, 'Soul Warden': 10 }), { cards, format: 'casual' });
  expect(r.ok ? [] : r.errors).toEqual([]);
  expect(grammarVariants()).toBeGreaterThan(0);
  vi.advanceTimersByTime(GRAMMAR_IDLE_MS + 10);
  expect(grammarVariants()).toBe(0);
});
