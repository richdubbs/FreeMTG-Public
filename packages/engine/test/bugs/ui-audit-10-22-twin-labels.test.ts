/**
 * A spell with two modes aimed at two permanents of the same name (Kolaghan's Command: destroy Memnite #1, 2 damage to Memnite #2): when the first leaves
 * during the resolution, the log still names the second "#2", as the cast line did, not "#1" (its number among the twins left).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';
import { card } from '../cloud/r3-cost/support';

const COMMAND = card('Kolaghan\'s Command', 'Instant', 'Choose two —\n• Return target creature card from your graveyard to your hand.\n• Target player discards a card.\n• Destroy target artifact.\n• Kolaghan\'s Command deals 2 damage to any target.', '{1}{B}{R}');
const MITE = card('Test Mite', 'Artifact Creature — Construct', '', '{0}', ['1', '1']);

describe('twins named during a resolution', () => {
  it('Kolaghan\'s Command on two Test Mites keeps their numbers', () => {
    let s: GameState = scenario(['Swamp', 'Mountain'], { p1: { hand: ['Kolaghan\'s Command'], battlefield: ['Swamp', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Test Mite', 'Test Mite', 'Test Mite'] }, defs: [COMMAND, MITE] });
    const mites = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Kolaghan\'s Command', 'hand', 'p1') });
    let n = 0;
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['2', '3'] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: mites[n++]! }] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'pass', player: 'p2' });
    const lines = s.log.map((l) => l.text);
    expect(lines.find((t) => t.includes('casts Kolaghan'))).toMatch(/targeting Test Mite \(#1\), Test Mite \(#2\)\./);
    expect(lines).toContain('Test Mite (#1) is destroyed.');
    expect(lines).toContain('Kolaghan\'s Command deals 2 damage to Test Mite (#2).');
    expect(lines.some((t) => /Test Mite \(#2\) is destroyed \(lethal damage/.test(t))).toBe(true);
  });
});
