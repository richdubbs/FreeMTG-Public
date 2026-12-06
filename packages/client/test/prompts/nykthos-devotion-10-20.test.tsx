/**
 * Nykthos, Shrine to Nyx ("Choose a color. Add an amount of mana of that color equal to your devotion to that color.", CR 700.5, 106.1b): each color of
 * the question says how much mana it gives now, so the player does not have to count the mana symbols of every permanent before choosing.
 */
import { describe, expect, it } from 'vitest';
import { act, click, find, renderPrompt, scenario } from './harness';
import { screen } from '@testing-library/react';

describe('chooseColor for devotion mana (CR 700.5)', () => {
  it('each color shows the mana it gives: black counts Gray Merchant {B}{B} and the hybrid {B/G}x4 of Deathless Knight; green only the hybrid', async () => {
    let s = scenario(['Nykthos, Shrine to Nyx', 'Swamp', 'Gray Merchant of Asphodel', 'Deathless Knight'], {
      p1: { battlefield: ['Nykthos, Shrine to Nyx', 'Swamp', 'Swamp', 'Gray Merchant of Asphodel', 'Deathless Knight'] },
    });
    const nykthos = find(s, 'Nykthos, Shrine to Nyx', 'battlefield');
    s = act(s, { type: 'activate', player: 'p1', source: nykthos, ability: 'p:0:1' });
    while (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
    expect(s.pending?.kind).toBe('chooseColor');
    const { conn } = renderPrompt(s);
    expect(screen.getByRole('button', { name: 'Black (B): 6 mana' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Green (G): 4 mana' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'White (W): 0 mana' })).toBeTruthy();
    await click('Black (B): 6 mana');
    expect(conn.lastAnswer()).toEqual({ kind: 'chooseColor', color: 'B' });
    expect(conn.state.players[0]!.manaPool.map((u) => u.type)).toEqual(['B', 'B', 'B', 'B', 'B', 'B']);
  });
});
