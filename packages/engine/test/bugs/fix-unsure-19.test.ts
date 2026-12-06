/** The prompt for counters a permanent enters with that the engine can't work out names the permanent, never its internal id (CR 614.1c). */
import { describe, expect, it } from 'vitest';
import { act, find, passBoth, scenario } from '../m3/scenario';
import { card, withAbilities } from '../m11/rules/helpers';

describe('the by-hand counters prompt names the permanent', () => {
  it('CR 614.1c: "... Add them with a counters operation on Test Grower, then confirm." with no object id', () => {
    const text = 'This creature enters with a +1/+1 counter on it for each opponent you have.';
    const grower = withAbilities(card('Test Grower', '{0}', 'Creature — Plant', text, ['0', '0']), [{ kind: 'manual', shape: 'unknown', text, reason: 'test', entersWithCounters: true } as never]);
    let s = scenario([], { defs: [grower], p1: { hand: ['Test Grower'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Grower', 'hand', 'p1') });
    s = passBoth(s);
    expect(s.pending?.kind).toBe('manualResolve');
    const prompt = s.pending!.prompt;
    expect(prompt).toContain('Add them with a counters operation on Test Grower, then confirm.');
    expect(prompt).not.toMatch(/\bo\d+\b/);
  });
});
