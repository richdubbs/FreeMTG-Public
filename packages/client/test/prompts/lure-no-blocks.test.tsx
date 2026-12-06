/** CR 509.1c: with Lure attacking, a declaration that ignores the requirement can't be submitted (the engine would refuse it). */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { put } from '../../../engine/test/m3/scenario';
import { click, declareAttackers, find, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from './harness';

describe('declareBlockers with a requirement (CR 509.1c)', () => {
  it('after Clear, "No blocks" is disabled while Lure requires a block', async () => {
    let s = scenario(['Grizzly Bears', 'Lure'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const attacker = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s.objects[put(s, 'p1', 'battlefield', 'Lure')]!.attachedTo = attacker;
    s = declareAttackers(toDeclareAttackers(s), [[attacker]]);
    s = toDeclareBlockers(s);
    expect(s.pending?.kind).toBe('declareBlockers');
    expect((s.pending as { mustObey?: number }).mustObey).toBe(1);
    renderPrompt(s);
    expect((screen.getByRole('button', { name: 'Confirm blocks' }) as HTMLButtonElement).disabled).toBe(false);
    await click('Clear');
    expect((screen.getByRole('button', { name: 'No blocks' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
