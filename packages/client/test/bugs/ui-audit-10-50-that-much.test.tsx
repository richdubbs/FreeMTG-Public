/**
 * A trigger on damage dealt that reads "that much damage" (Screaming Nemesis, Boros Reckoner, CR 120.3, 603.2) shows on the stack how much damage was dealt,
 * the amount it will deal; a trigger with no "that much" (Strong, the Brutish Thespian) shows nothing.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { answer, castAuto, find, passBoth, scenario } from '../prompts/harness';
import { inStack } from '../board/stack-zoom';

function boltOwn(creature: string) {
  let s = scenario([creature, 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: [creature, 'Mountain'] } });
  const id = find(s, creature, 'battlefield', 'p1');
  s = passBoth(castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id }] }] }));
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
  return s;
}

describe('"that much damage" on the stack', () => {
  it('Screaming Nemesis dealt 3 by Lightning Bolt: its trigger says 3 damage was dealt, for both players', () => {
    const s = boltOwn('Screaming Nemesis');
    for (const p of ['p1', 'p2'] as const) {
      const items = stackItems(viewFor(s, p));
      expect(items.map((i) => i.name)).toEqual(['Screaming Nemesis']);
      expect(items[0]!.thatMuch).toBe(3);
    }
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(inStack('.stack-that-much').map((e) => e.textContent)).toEqual(['That much: 3 damage was dealt']);
  });
  it('negative: Strong, the Brutish Thespian (enrage without "that much"), no such line', () => {
    const s = boltOwn('Strong, the Brutish Thespian');
    const items = stackItems(viewFor(s, 'p1'));
    expect(items.map((i) => i.name)).toEqual(['Strong, the Brutish Thespian']);
    expect(items[0]!.thatMuch).toBeUndefined();
  });
});
