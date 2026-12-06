/**
 * Dividing a spell's damage among its targets (CR 601.2d): each row shows what the share does, as the combat damage screen does: a creature's toughness,
 * the damage already marked on it and its lethal damage (CR 120.6, 704.5g), a player's life now and after.
 */
import { act as reactAct, fireEvent, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { act, click, find, pendingKind, renderPrompt, scenario, tweak } from './harness';

async function type(label: string, value: string): Promise<void> {
  await reactAct(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
}

const rows = () => [...document.querySelectorAll('.prompt-table tr')].map((r) => r.textContent ?? '');

describe('chooseDivision shows each target\'s toughness, marked damage and life', () => {
  const fire = (damaged: boolean) => {
    let s = scenario(['Fire // Ice', 'Hill Giant', 'Grizzly Bears', 'Mountain'], {
      p1: { hand: ['Fire // Ice'], battlefield: ['Mountain', 'Mountain'] },
      p2: { battlefield: ['Hill Giant', 'Grizzly Bears'] },
    });
    const giant = find(s, 'Hill Giant', 'battlefield');
    if (damaged) s = tweak(s, (t) => void (t.objects[giant]!.damage = 1));
    return { s: act(s, { type: 'cast', player: 'p1', card: find(s, 'Fire // Ice', 'hand') }), giant, bears: find(s, 'Grizzly Bears', 'battlefield') };
  };

  it('Fire on a Hill Giant with 1 damage marked and the player', async () => {
    const { s, giant } = fire(true);
    const { conn } = renderPrompt(s);
    await click(`Board ${giant}`);
    await click(/^Bob \(/);
    await click('Choose targets');
    expect(pendingKind(conn)).toBe('chooseDivision');
    const [g, p] = rows();
    expect(g).toContain('3/3, 1 damage marked, lethal: 2');
    expect(p).toContain('life 20, after: 19');
    await type(`Amount for ${screen.getAllByRole('rowheader')[0]!.textContent}`, '0');
    await type(`Amount for ${screen.getAllByRole('rowheader')[1]!.textContent}`, '2');
    expect(rows()[1]).toContain('life 20, after: 18');
  });

  it('Fire on an undamaged Grizzly Bears: toughness and lethal damage, no "marked"', async () => {
    const { s, bears, giant } = fire(false);
    renderPrompt(s);
    await click(`Board ${bears}`);
    await click(`Board ${giant}`);
    await click('Choose targets');
    const [b, g] = rows();
    expect(b).toContain('2/2, lethal: 2');
    expect(g).toContain('3/3, lethal: 3');
    expect(b! + g!).not.toContain('marked');
  });
});

describe('the trample target\'s − and + on the damage stage', () => {
  it('get a width of their own (the column centres its items, so a row of shares would shrink to nothing)', () => {
    const css = readFileSync(path.join(__dirname, '../../src/prompts/prompts.css'), 'utf8');
    expect(css).toMatch(/\.prompt-dmg-target > \.prompt-dmg-steps \{\s*width: 92px;/);
  });
});
