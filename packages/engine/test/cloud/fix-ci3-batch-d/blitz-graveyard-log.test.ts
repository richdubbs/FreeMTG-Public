/**
 * CR 702.152a, 118.9: Tenacious Underdog cast from its owner's graveyard for its blitz cost. The log names the way it was cast in plain words ("with blitz"),
 * not the internal name of its second blitz ability.
 */
import { describe, expect, it } from 'vitest';
import { listLegalActions } from '../../../src/index';
import { act, answer, find, scenario } from '../../m4/helpers';

describe('CR 702.152a: the log of a blitz cast from the graveyard', () => {
  it('reads "casts Tenacious Underdog from their graveyard with blitz."', () => {
    let s = scenario(['Tenacious Underdog', 'Swamp'], { p1: { graveyard: ['Tenacious Underdog'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] } });
    const dog = find(s, 'Tenacious Underdog', 'graveyard', 'p1');
    const blitz = listLegalActions(s, 'p1').find((a) => a.action.type === 'cast' && (a.action as { card?: string }).card === dog && /blitz/.test(a.label));
    expect(blitz).toBeDefined();
    s = act(s, blitz!.action);
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true });
    const line = s.log.map((l) => l.text).find((t) => /casts Tenacious Underdog/.test(t));
    expect(line).toBe('Alice casts Tenacious Underdog from their graveyard with blitz.');
  });
});
