/** Declare blockers with the prompt's chips only: several blockers on one attacker (CR 509.1a), and Clear clears the creature being placed too. */
import { screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { click, clickEl, declareAttackers, find, findAll, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from '../prompts/harness';

function toBlocks(attacker: string, blockers: string[]): GameState {
  let s = scenario([attacker, ...blockers], { p1: { battlefield: [attacker] }, p2: { battlefield: blockers } });
  s = declareAttackers(toDeclareAttackers(s), [[find(s, attacker, 'battlefield', 'p1')]]);
  return toDeclareBlockers(s);
}

const chip = (name: RegExp) => screen.getAllByRole('button', { name }).find((b) => b.classList.contains('prompt-chip'))!;

describe('declare blockers with the chips', () => {
  it('CR 509.1a: a second and a third blocker go on an attacker that already has one', async () => {
    const s = toBlocks('Hill Giant', ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears']);
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    const { conn } = renderPrompt(s);
    for (const n of [1, 2, 3]) {
      await clickEl(chip(new RegExp(`^Grizzly Bears #${n}`)));
      await clickEl(chip(/^Hill Giant/));
    }
    expect(screen.getByRole('list', { name: 'Blocks' }).querySelectorAll('li')).toHaveLength(3);
    await click('Confirm blocks');
    expect(conn.lastAnswer()).toEqual({ kind: 'declareBlockers', blocks: bears.map((b) => ({ blocker: b, attacker: giant })) });
  });

  it('Clear takes back the blocks and the creature being placed', async () => {
    const s = toBlocks('Hill Giant', ['Grizzly Bears', 'Grizzly Bears']);
    renderPrompt(s);
    await clickEl(chip(/^Grizzly Bears #1/));
    await clickEl(chip(/^Hill Giant/));
    await clickEl(chip(/^Grizzly Bears #2/));
    await click('Clear');
    expect(screen.getByText('Click a creature to block with, then the attacker it blocks.')).toBeTruthy();
  });
});
