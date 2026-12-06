/**
 * Keyboard focus lost to the page: a focused element that goes away after the prompt changed (a card cast from the hand) or that sits in an inert prompt
 * slot (the board still animating) leaves the focus on the page body; the prompt takes it back on its text so a keyboard player goes on from the decision.
 */
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { act, find, renderPrompt, scenario } from './harness';

const bolt = () => {
  const s = scenario(['Mountain', 'Lightning Bolt', 'Grizzly Bears'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
  return act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
};

const outsideButton = () => {
  const box = document.createElement('div');
  const button = document.createElement('button');
  button.textContent = 'Lightning Bolt';
  box.appendChild(button);
  document.body.appendChild(box);
  button.focus();
  return { box, button };
};

const promptText = () => document.querySelector('.prompt-text') as HTMLElement;

describe('focus lost to the page comes back to the prompt (CR 601.2c target prompt)', () => {
  it('a focused element made inert loses the focus: the prompt text takes it', async () => {
    renderPrompt(bolt());
    const { box, button } = outsideButton();
    expect(document.activeElement).toBe(button);
    box.setAttribute('inert', '');
    button.blur(); // what the browser does to a focused element that becomes inert
    await waitFor(() => expect(document.activeElement).toBe(promptText()));
    box.remove();
  });

  it('while the prompt itself is inert the focus waits, and moves to the text once it is not', async () => {
    renderPrompt(bolt());
    const bar = document.querySelector('.prompt-bar')!.parentElement!;
    const { box, button } = outsideButton();
    bar.setAttribute('inert', '');
    box.setAttribute('inert', '');
    button.blur();
    await new Promise((r) => setTimeout(r, 120));
    expect(document.activeElement).toBe(document.body);
    bar.removeAttribute('inert');
    await waitFor(() => expect(document.activeElement).toBe(promptText()));
    box.remove();
  });

  it('a focus that leaves a button that stays (a click on the table) is not taken', async () => {
    renderPrompt(bolt());
    const { box, button } = outsideButton();
    button.blur();
    await new Promise((r) => setTimeout(r, 120));
    expect(document.activeElement).toBe(document.body);
    box.remove();
  });
});
