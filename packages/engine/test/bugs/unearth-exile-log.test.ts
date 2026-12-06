/**
 * Unearth (CR 702.84a): an unearthed creature that would leave the battlefield is exiled instead. The log says it was destroyed first, then where it went and why
 * ("(unearth)"), not the card's own name in brackets.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { find, scenario } from '../m5/helpers';
import { activate, resolveTop } from '../m5/cr-examples/helpers';
import { destroy } from '../../src/rules/destroy';
import { run } from '../m6/replace/support';

function unearthed(): { s: GameState; zombie: string } {
  const s0 = scenario(['Dregscape Zombie', 'Swamp'], { p1: { graveyard: ['Dregscape Zombie'], battlefield: ['Swamp'] } });
  const s = resolveTop(activate(s0, find(s0, 'Dregscape Zombie', 'graveyard')));
  return { s, zombie: find(s, 'Dregscape Zombie', 'battlefield') };
}

describe('unearth: the log of a destroyed unearthed creature', () => {
  it('says it is destroyed, then that it is exiled instead because of unearth', () => {
    const { s, zombie } = unearthed();
    const before = s.log.length;
    const r = run(s, (g) => destroy(g, zombie, { reason: 'lethal damage from Shock' }));
    const lines = r.g.s.log.slice(before).map((e) => e.text);
    const destroyed = lines.findIndex((t) => t === 'Dregscape Zombie is destroyed (lethal damage from Shock).');
    const exiled = lines.findIndex((t) => t === 'Dregscape Zombie is put into exile instead (unearth).');
    expect(lines).toContain('Dregscape Zombie is destroyed (lethal damage from Shock).');
    expect(lines).toContain('Dregscape Zombie is put into exile instead (unearth).');
    expect(destroyed).toBeLessThan(exiled);
    const seqs = r.g.s.log.map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
  });
});
