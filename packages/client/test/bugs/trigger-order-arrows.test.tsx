/**
 * CR 603.3b: ordering triggered abilities in the narrow side panel of a laptop-size window. Each row's two move buttons are small arrows one above the
 * other at the row's end, so the ability text keeps the row's width (with "Up" and "Down" side by side a row took about 140px and one row showed at a
 * time). Real engine state: Soul Warden and Soul's Attendant both see Elvish Visionary enter.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '@openmtg/engine';
import { act, click, find, renderPrompt, scenario } from '../prompts/harness';

const ATTENDANT = compileCard({ name: "Soul's Attendant", layout: 'normal', mana_cost: '{W}', type_line: 'Creature — Human Cleric', oracle_text: 'Whenever another creature enters, you may gain 1 life.', colors: ['W'], keywords: [], power: '1', toughness: '1' } as OracleCard);

function threeTriggers(): GameState {
  let s = scenario(['Soul Warden', 'Elvish Visionary', 'Forest'], {
    p1: { hand: ['Elvish Visionary'], battlefield: ['Soul Warden', "Soul's Attendant", 'Forest', 'Forest'] },
    defs: [ATTENDANT],
  });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Elvish Visionary', 'hand') });
  while (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
  return act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
}

describe('order of triggered abilities: stacked arrows', () => {
  it('each row has an up and a down arrow in one stacked box, named for the row', async () => {
    const s = threeTriggers();
    expect(s.pending?.kind).toBe('order');
    const items = (s.pending as { items: { id: string; label: string }[] }).items;
    expect(items).toHaveLength(3);
    const { conn } = renderPrompt(s);
    const rows = [...screen.getByRole('list', { name: 'Order' }).querySelectorAll('li')];
    expect(rows).toHaveLength(3);
    for (const [i, row] of rows.entries()) {
      const box = row.querySelector('.prompt-order-moves.is-stacked');
      expect(box).not.toBeNull();
      const [up, down] = within(box as HTMLElement).getAllByRole('button');
      expect(up!.textContent).toBe('▲');
      expect(down!.textContent).toBe('▼');
      expect(up!.getAttribute('aria-label')).toMatch(/^Move up: /);
      expect(down!.getAttribute('aria-label')).toMatch(/^Move down: /);
      expect((up as HTMLButtonElement).disabled).toBe(i === 0);
      expect((down as HTMLButtonElement).disabled).toBe(i === rows.length - 1);
    }
    // the arrows still move the row: the first one moved to the end resolves first
    const first = items[0]!.label.split(':')[0]!;
    await click(new RegExp(`^Move down: ${first}`));
    await click(new RegExp(`^Move down: ${first}`));
    await click('OK');
    expect(conn.lastAnswer()).toEqual({ kind: 'order', ids: [items[1]!.id, items[2]!.id, items[0]!.id] });
    expect(conn.errors).toEqual([]);
  });

  it('the stylesheet stacks the arrows in a column that does not grow', () => {
    const css = readFileSync(path.resolve(__dirname, '../../src/prompts/prompts.css'), 'utf8');
    const rule = css.match(/\.prompt-order \.prompt-order-moves\.is-stacked \{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toMatch(/flex-direction:\s*column/);
    expect(rule).toMatch(/flex:\s*none/);
  });
});
