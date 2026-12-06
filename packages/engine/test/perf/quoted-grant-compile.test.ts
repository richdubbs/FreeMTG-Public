/**
 * A spell that grants a long quoted ability with "gets ... and gains ... and \"...\"" (Duelist's Flame) compiles in about the time of the quoted ability on its own:
 * the quote is parsed once and rendered once for every reading of the sentence around it, and the render gate does not copy it into each reading of the verb.
 */
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../src/index';
import { firstAlt, parseMarked, serializeMarked } from '../../src/render/text';
import { getCard } from '../fixtures/index';

describe('compiling a long quoted grant', () => {
  it("Duelist's Flame compiles fully in well under the 6 to 8 s it took", () => {
    compileCard({ ...getCard('Swooping Pteranodon'), name: 'Warm Up Probe' });
    const t = performance.now();
    const def = compileCard({ ...getCard("Duelist's Flame"), name: 'Duelist Probe' });
    const ms = performance.now() - t;
    expect(def.automation.level).toBe('full');
    expect(ms).toBeLessThan(4000);
  });

  it('reads marked text as before: groups, nested groups, a missing close, a stray separator', () => {
    const O = '', S = '', C = '';
    const text = `a ${O}b${S}c ${O}d${S}e${C}${C} f ${O}g${S}h`;
    expect(parseMarked(text)).toEqual(['a ', { alts: [['b'], ['c ', { alts: [['d'], ['e']] }]] }, ' f ', { alts: [['g'], ['h']] }]);
    expect(firstAlt(text)).toBe('a b f g');
    expect(firstAlt(`x${O}\u0004y${S}z${C}`)).toBe('xy');
    expect(firstAlt(`${O}a${C}x${S}y`)).toBe('ax');
    expect(serializeMarked(parseMarked(`a ${O}b${S}c${C}`))).toBe(`a ${O}b${S}c${C}`);
  });
});
