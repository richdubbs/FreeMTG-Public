/**
 * Blood Artist with a creature of each player dying at once (Wrath of God): the drain triggers do the same thing in either order (CR 603.3b), so the
 * prompt goes straight to the target question; two different triggers still show the order list.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { GameState } from '@openmtg/engine';
import { act, find, renderPrompt, scenario } from '../prompts/harness';

function toTriggers(s: GameState): GameState {
  for (let i = 0; i < 12 && s.pending?.kind !== 'order' && s.pending?.kind !== 'chooseTargets'; i++) {
    const d = s.pending!;
    s = d.kind === 'payCost'
      ? act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'payCost', auto: true } })
      : act(s, { type: 'pass', player: d.player });
  }
  return s;
}

describe('no order list for triggers that do the same thing', () => {
  it('Blood Artist, Wrath of God kills a creature of each player: the target question shows, not an order list', () => {
    let s = scenario(['Wrath of God', 'Plains', 'Blood Artist', 'Grizzly Bears'], {
      p1: { hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Blood Artist'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    s = toTriggers(act(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') }));
    expect(s.pending?.kind).toBe('chooseTargets');
    renderPrompt(s);
    expect(screen.queryByRole('list', { name: 'Order' })).toBeNull();
  });

  it('two different triggers (Soul Warden and Elvish Visionary) still show the order list', () => {
    let s = scenario(['Soul Warden', 'Elvish Visionary', 'Forest'], { p1: { hand: ['Elvish Visionary'], battlefield: ['Soul Warden', 'Forest', 'Forest'] } });
    s = toTriggers(act(s, { type: 'cast', player: 'p1', card: find(s, 'Elvish Visionary', 'hand') }));
    expect(s.pending?.kind).toBe('order');
    renderPrompt(s);
    expect(screen.getByRole('list', { name: 'Order' })).toBeTruthy();
  });
});
