/**
 * A wide attack (CR 508.1, 509.1h): the blockers question says how many creatures attack the player and their total power, and how many have no blocker yet,
 * so a row of attackers wider than the screen can still be read. Fewer than three attackers: no such line.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { clickEl, declareAttackers, findAll, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from './harness';

describe('declareBlockers: a wide attack in one line', () => {
  it('four Grizzly Bears attack: "Attacking you: 4 creatures, total power 8"; one block makes it 3 and 6', async () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = declareAttackers(toDeclareAttackers(s), findAll(s, 'Grizzly Bears', 'battlefield', 'p1').map((id) => [id] as [string]));
    s = toDeclareBlockers(s);
    expect(s.pending?.kind).toBe('declareBlockers');
    renderPrompt(s);
    expect(screen.getByText('Attacking you: 4 creatures, total power 8. Not blocked yet: 4, power 8.')).toBeTruthy();
    const [blocker] = screen.getByRole('group', { name: 'Your creatures that can block' }).querySelectorAll('button');
    await clickEl(blocker!);
    const [attacker] = screen.getByRole('group', { name: 'Attackers' }).querySelectorAll('button');
    await clickEl(attacker!);
    expect(screen.getByText('Attacking you: 4 creatures, total power 8. Not blocked yet: 3, power 6.')).toBeTruthy();
  });
  it('two attackers: no count line', () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = declareAttackers(toDeclareAttackers(s), findAll(s, 'Grizzly Bears', 'battlefield', 'p1').map((id) => [id] as [string]));
    renderPrompt(toDeclareBlockers(s));
    expect(screen.queryByText(/^Attacking you:/)).toBeNull();
  });
});
