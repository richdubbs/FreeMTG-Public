/**
 * CR 119.4, 104.3b: at 2 life, Gitaxian Probe's {U/P} with no blue source can only be paid with the last 2 life; the payment question says that the automatic
 * payment would cost the last life, not that no automatic payment was found.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { act, answer, find, renderPrompt, scenario } from '../prompts/harness';

describe('paying with the last life (CR 119.4, 104.3b)', () => {
  it('Gitaxian Probe at 2 life: "Every way to pay this automatically would cost your last life"', () => {
    const s = scenario(['Gitaxian Probe'], { p1: { hand: ['Gitaxian Probe'] }, life: 2 });
    let pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Gitaxian Probe', 'hand', 'p1') });
    if (pay.pending?.kind === 'chooseTargets') pay = answer(pay, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(pay.pending).toMatchObject({ kind: 'payCost', autoPayable: false, autoLethal: true });
    renderPrompt(pay);
    expect(screen.getByText(/^Every way to pay this automatically would cost your last life: choose sources by hand/)).toBeTruthy();
  });
});
