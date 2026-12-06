/**
 * CR 605.3b: a mana ability's mana is logged once: Doubling Cube's line "taps Doubling Cube for {G}{G}." is not preceded by the lines of its own effect
 * ("adds {G}{G}."), which would read as twice the mana.
 */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

describe('CR 605.3b: Doubling Cube\'s mana in the log', () => {
  it('5 {G} floating, the Cube pays {3} and doubles the 2 left: one line for its {G}{G}', () => {
    let s = scenario(['Doubling Cube'], { p1: { battlefield: ['Doubling Cube'] } });
    s.players[0]!.manaPool.push(...Array.from({ length: 5 }, () => ({ type: 'G' }) as never));
    const cube = find(s, 'Doubling Cube', 'battlefield');
    const before = s.log.length;
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === cube)!.action);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.players[0]!.manaPool.map((u) => u.type).join('')).toBe('GGGG');
    const log = s.log.slice(before).map((l) => l.text);
    expect(log.filter((l) => /\{G\}\{G\}\.$/.test(l) && !/pays/.test(l))).toEqual(['Alice taps Doubling Cube for {G}{G}.']);
  });
});
