/**
 * The X question (CR 107.3a, 601.2b) has a "Most (N)" button that sets X to the largest value the player can pay; other number questions don't.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { act, click, find, renderPrompt, scenario } from './harness';

describe('the X question offers the most the player can pay', () => {
  it('Fireball with four Mountains: Most (3) picks X = 3', async () => {
    let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseNumber', min: 0, max: 3 });
    const { conn } = renderPrompt(s);
    await click('Most you can pay: 3');
    expect((screen.getByRole('button', { name: 'Most you can pay: 3' }) as HTMLButtonElement).disabled).toBe(true);
    await click('Choose 3');
    expect(conn.lastAnswer()).toEqual({ kind: 'chooseNumber', n: 3 });
    expect(conn.errors).toEqual([]);
  });
  it('a range of only 0 to 1 needs no such button', () => {
    let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Mountain', 'Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    renderPrompt(s);
    expect(screen.queryByRole('button', { name: /Most you can pay/ })).toBeNull();
  });
});
