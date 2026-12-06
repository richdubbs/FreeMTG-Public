/**
 * Bug F2-1: Duelist's Flame took 6 to 8 seconds to compile (a typical card: tens of milliseconds): every reading of its outer sentence rendered its quoted
 * ability again, and each rendering re-read texts of millions of characters. Measured after a variant of the card has compiled once (the template sets it uses
 * are compiled once per process); the limit is generous for a loaded machine (it took about 6 s here, now under 2 s).
 */
import { describe, expect, it } from 'vitest';
import { compileCardDetailed, defaultCompileSources } from '../../src/index';
import { getCard } from '../fixtures';

describe("F2-1: Duelist's Flame compile time", () => {
  it('compiles in under 4 seconds once the compiler is warm', () => {
    const card = getCard("Duelist's Flame");
    compileCardDetailed({ ...card, name: 'Warm Flame', oracle_text: card.oracle_text!.replace('+X/+0', '+X/+1') }, defaultCompileSources());
    const t = Date.now();
    const r = compileCardDetailed(card, defaultCompileSources());
    const ms = Date.now() - t;
    expect(r.def.faces[0]!.abilities.some((a) => a.kind === 'manual')).toBe(false);
    expect(ms).toBeLessThan(4000);
  }, 120_000);
});
