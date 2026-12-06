/**
 * Bug W3-5: a mana ability that adds nothing (Paliano, the High City outside a draft: no color was chosen) logs "for no mana", not an empty mana string.
 */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { act, scenario } from '../m3/scenario';

describe('W3-5: Paliano, the High City outside a draft', () => {
  it('logs that it tapped for no mana', () => {
    const s = scenario(['Paliano, the High City'], { p1: { battlefield: ['Paliano, the High City'] } });
    const a = legalActions(s, 'p1').find((x) => x.label.includes('Paliano'));
    expect(a).toBeDefined();
    const t = act(s, a!.action);
    const lines = t.log.map((e) => (typeof e === 'string' ? e : (e as { text: string }).text));
    const line = lines.find((x) => /taps Paliano/.test(x));
    expect(line).toBe('Alice taps Paliano, the High City for no mana.');
  });
});
