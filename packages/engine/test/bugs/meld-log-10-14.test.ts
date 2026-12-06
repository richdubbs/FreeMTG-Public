/**
 * The log of a meld (CR 701.42a): the meld and meldPair actions say what they did ("Alice melds them into Chittering Host."), with no bare
 * "Graf Rats: meld pair." / "Graf Rats: meld." line before it.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../src/index';
import { scenario } from '../m5/helpers';
import { resolveTop } from '../m5/cr-examples/helpers';
import { passUntil } from '../m4/helpers';

describe('the log of a meld', () => {
  it('Graf Rats and Midnight Scavengers: one line for the meld, none naming the action alone', () => {
    let s: GameState = scenario(['Graf Rats', 'Midnight Scavengers', 'Chittering Host'], { p1: { battlefield: ['Graf Rats', 'Midnight Scavengers'] } });
    s = passUntil(s, (x) => x.zones.stack.length > 0, 'the Graf Rats trigger');
    s = resolveTop(s);
    const lines = s.log.map((l) => l.text);
    expect(lines).toContain('Alice melds them into Chittering Host.');
    expect(lines.filter((t) => /: meld( pair)?\.$/.test(t))).toEqual([]);
  });
});
