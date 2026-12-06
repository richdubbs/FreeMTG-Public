/**
 * Keyboard focus when the player's next question arrives while the prompt slot is still inert (the board animating the last change, e.g. at the end of the
 * opponent's turn), and when the pressed button turns disabled instead of going away ("Attack with all"): the prompt text takes the focus once it can.
 */
import { waitFor } from '@testing-library/react';
import { act as reactAct } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, find, renderPrompt, scenario } from './harness';

const cards = ['Mountain', 'Lightning Bolt', 'Grizzly Bears'];
const setup = () => scenario(cards, { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
const bolt = (s = setup()) => act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
const promptText = () => document.querySelector('.prompt-text') as HTMLElement;

// A browser refuses the focus to an element inside an inert subtree (jsdom does not model `inert`).
const refuseInert = () => {
  const realFocus = HTMLElement.prototype.focus;
  return vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, opts?: FocusOptions) {
    if (this.closest('[inert]') === null) realFocus.call(this, opts);
  });
};

afterEach(() => vi.restoreAllMocks());

describe('the next question gets the keyboard focus once its slot is not inert (CR 117.1 priority after the wait)', () => {
  it('a new question shown while the slot is inert takes the focus when the slot stops being inert', async () => {
    const start = setup();
    const { conn } = renderPrompt(start);
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    const slot = document.querySelector('.prompt-bar')!.parentElement!;
    refuseInert();
    slot.setAttribute('inert', '');
    await reactAct(async () => conn.set(bolt(start)));
    await new Promise((r) => setTimeout(r, 120));
    expect(document.activeElement).toBe(document.body);
    slot.removeAttribute('inert');
    await waitFor(() => expect(document.activeElement).toBe(promptText()));
  });

  it('a focus the player moved meanwhile is left where it is', async () => {
    const start = setup();
    const { conn } = renderPrompt(start);
    (document.activeElement as HTMLElement | null)?.blur();
    const slot = document.querySelector('.prompt-bar')!.parentElement!;
    refuseInert();
    slot.setAttribute('inert', '');
    await reactAct(async () => conn.set(bolt(start)));
    const other = document.createElement('button');
    document.body.appendChild(other);
    other.focus();
    slot.removeAttribute('inert');
    await new Promise((r) => setTimeout(r, 120));
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it('a focused button that turns disabled gives the focus to the prompt text', async () => {
    renderPrompt(bolt());
    const button = document.createElement('button');
    document.body.appendChild(button);
    button.focus();
    button.blur(); // what the browser does to a focused button that becomes disabled (jsdom keeps the focus on a disabled button)
    button.disabled = true;
    await waitFor(() => expect(document.activeElement).toBe(promptText()));
    button.remove();
  });
});
