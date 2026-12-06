/**
 * CR 201.5, 113.1c (unverified numbers): a "~" inside a quoted ability (Urza's Saga's Construct: 'This token gets +1/+1 for each artifact you control.') is the
 * object that has that ability, not the Saga: the "triggers:" log line reads it with the Oracle words, even inside a quote within a quote.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { scenario } from '../../m3/scenario';
import { defs } from './oracle';

/** Urza's Saga with one lore counter: as Alice's precombat main phase begins it gets its second, and chapter II triggers (CR 714.2b, 714.3b). */
export function sagaChapterII(): GameState {
  const s: GameState = scenario(['Island'], { defs: defs("Urza's Saga"), p1: { battlefield: [{ name: "Urza's Saga", counters: { lore: 1 } }] } });
  const top = s.zones.stack[0];
  if (top === undefined || s.objects[top]!.stack?.abilityRef?.key !== 'p:0:1') throw new Error('chapter II is not on the stack');
  return s;
}

describe('the log line of Urza\'s Saga chapter II', () => {
  it('says the token "with \'This token gets +1/+1 ...\'", not the Saga and not "this object"', () => {
    const s = sagaChapterII();
    expect(s.zones.stack).toHaveLength(1);
    const line = s.log.map((l) => l.text).find((l) => /triggers/.test(l) && /Construct/.test(l));
    expect(line).toContain("with 'This token gets +1/+1 for each artifact you control.'");
  });
});
