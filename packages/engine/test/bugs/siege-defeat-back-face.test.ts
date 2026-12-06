/**
 * Invasion of Ergamon // Truga Cliffcharger (CR 310.12b, 712.11a): "When the last defense counter is removed from this permanent, exile it, then you may cast it
 * transformed without paying its mana cost." Casting it transformed casts its back face, so the question names that face.
 */
import { describe, expect, it } from 'vitest';
import { find, runCombat, scenario, pass } from '../m4/helpers';

const SIEGE = 'Invasion of Ergamon // Truga Cliffcharger';

describe('Siege defeat: the question names the back face', () => {
  it('CR 712.11a: "Cast Invasion of Ergamon transformed ...? It is cast as Truga Cliffcharger."', () => {
    const s0 = scenario(['Hill Giant', SIEGE], { p1: { battlefield: ['Hill Giant', { name: SIEGE, counters: { defense: 3 } }] } });
    let s = runCombat(s0, { attack: [[find(s0, 'Hill Giant', 'battlefield'), find(s0, SIEGE, 'battlefield')]], until: 'combatDamage' });
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending!.prompt).toBe('Cast Invasion of Ergamon transformed without paying its mana cost? It is cast as Truga Cliffcharger.');
  });
});
