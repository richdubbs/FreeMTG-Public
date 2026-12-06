/**
 * Round edh-j-120 (code edhj120): the parser and renderer changes of the round, with their near misses (fail closed). Synthetic wordings only (design 6.10). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { card, full } from '../r4-cost/support';

describe('CR 508.1a-b: "that didn\'t attack this turn, except for creatures that couldn\'t attack" (filter couldAttackThisTurn)', () => {
  const body = "At the beginning of the end step, destroy all untapped creatures that didn't attack this turn, except for creatures that couldn't attack.";
  it('is full and keeps the exception', () => {
    const d = card('Test G', 'Enchantment', body);
    expect(full(d)).toBe(true);
    expect(JSON.stringify(d.faces)).toContain('"couldAttackThisTurn":true');
  });
  it('near miss: another exception stays manual', () => {
    expect(full(card('Test H', 'Enchantment', body.replace("couldn't attack", "can't block")))).toBe(false);
  });
  it('without the exception the creatures that could not attack are not spared', () => {
    const d = card('Test I', 'Enchantment', "At the beginning of the end step, destroy all untapped creatures that didn't attack this turn.");
    expect(JSON.stringify(d.faces)).not.toContain('couldAttackThisTurn');
  });
});
