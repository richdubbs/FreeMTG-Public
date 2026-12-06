/**
 * Hold priority and Resolve all say on screen what they do (the app shows no hover text): while holding, until when; with something on the stack, what
 * Resolve all does and what ends it. The line under the stop lights says the game stops there only when the player can do something.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { stopCaption } from '../../src/board/PhaseBar';
import { passButtonsLine } from '../../src/prompts/PriorityPrompt';
import { castAuto, click, renderPrompt, scenario } from './harness';

const text = () => document.querySelector('.prompt-pass-buttons')?.textContent ?? null;

describe('the pass buttons explained on screen', () => {
  it('nothing is said while not holding and the stack is empty', () => {
    renderPrompt(scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] }, stops: { fullControl: false } }));
    expect(text()).toBeNull();
  });

  it('turning Hold priority on toggles the button without rendering a verbose hint paragraph', async () => {
    renderPrompt(scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] }, stops: { fullControl: false } }));
    await click('Hold priority');
    expect(screen.getByRole('button', { name: 'Holding priority' })).toBeTruthy();
    expect(text()).toBeNull();
    expect(passButtonsLine(true, false)).toMatch(/every step until this turn ends/);
    await click('Holding priority');
    expect(text()).toBeNull();
  });

  it('with something on the stack, Resolve all button is shown without rendering a verbose hint paragraph', () => {
    const t = castAuto(scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } }), 'Grizzly Bears');
    renderPrompt(t);
    expect(screen.getByRole('button', { name: 'Resolve all' })).toBeTruthy();
    expect(text()).toBeNull();
    expect(passButtonsLine(false, true)).toMatch(/until the stack is empty.*asked again/);
  });

  it('the stop lights line says the game stops there when the player can do something', () => {
    expect(stopCaption(false)).toMatch(/where the game stops for you when you can do something/);
  });
});
