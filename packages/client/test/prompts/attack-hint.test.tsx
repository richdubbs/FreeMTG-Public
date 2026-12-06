/** The two-player declare-attackers prompt says how to choose attackers, as the blockers prompt does. */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { click, clickEl, find, renderPrompt, scenario, toDeclareAttackers } from './harness';

describe('declare attackers hint (two players)', () => {
  it('tells the player to click the creatures that attack, and the chip still toggles', async () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    s = toDeclareAttackers(s);
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const { conn } = renderPrompt(s);
    expect(screen.getByText(/^Click the creatures that attack, on the table or here \(click one again to take it back\), then press Attack\./)).toBeTruthy();
    const chip = screen.getAllByRole('button', { name: /^Grizzly Bears/ }).find((b) => b.classList.contains('prompt-chip'))!;
    await clickEl(chip);
    await click('Attack with 1');
    expect(conn.lastAnswer()).toEqual({ kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }] });
  });
});
